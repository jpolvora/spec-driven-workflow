# Conformance judge — 00107-us-145-retro-retro-001-sdw-batch-resume

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (1)
- AC1: The system shall deliver requirements for remote work item #145: Retro RETRO-001: sdw-batch resume must reconcile paused run before already-implemented registry skip

## Code diff (3 file(s), 16147 byte(s))

### Touched files
- skills/sdw-batch/scripts/batch_queue.cjs
- tests/sdw_batch.test.cjs
- tests/sdw_batch_resume_reconcile.test.cjs

```diff
diff --git a/skills/sdw-batch/scripts/batch_queue.cjs b/skills/sdw-batch/scripts/batch_queue.cjs
index df4dc1a..ff2188c 100644
--- a/skills/sdw-batch/scripts/batch_queue.cjs
+++ b/skills/sdw-batch/scripts/batch_queue.cjs
@@ -975,15 +975,27 @@ function executeQueue(manifest, config, options) {
       continue;
     }
     // Re-check the registry per item so a spec completed since the manifest was
-    // created is never implemented twice, including on resume.
-    if (item.status !== 'already_implemented' && implemented.has(item.slug)) {
+    // created is never implemented twice, including on resume. A recorded run
+    // reconciles first (RETRO-001): Step 6 writes the registry `completed`
+    // before Step 8, so a paused/in-progress run must delegate `sdw-run resume`
+    // and a completed run must reconcile, never skip past delivery. The
+    // registry skip applies only to items with no open run.
+    const priorRunState = readRunState(config, item.runId);
+    const hasOpenRun = Boolean(item.runId) && (
+      (priorRunState && ['paused', 'in_progress', 'completed'].includes(priorRunState.status))
+      || ['in_progress', 'awaiting_implementation', 'awaiting_judgment'].includes(item.status)
+    );
+    if (!hasOpenRun && item.status !== 'already_implemented' && implemented.has(item.slug)) {
       item.status = 'already_implemented';
       item.skipReason = `already implemented (index.specs.md status: ${implemented.get(item.slug)})`;
       saveManifest(config, manifest);
     }
     if (item.status === 'already_implemented') {
-      say(options, `[sdw-batch] Skipping already-implemented specification [${item.index + 1}/${manifest.total}]: ${item.slug} (${item.skipReason})`);
-      continue;
+      if (!hasOpenRun) {
+        say(options, `[sdw-batch] Skipping already-implemented specification [${item.index + 1}/${manifest.total}]: ${item.slug} (${item.skipReason})`);
+        continue;
+      }
+      item.skipReason = null;
     }
 
     manifest.currentIndex = i;
diff --git a/tests/sdw_batch.test.cjs b/tests/sdw_batch.test.cjs
index eb7fb80..87ffb1f 100644
--- a/tests/sdw_batch.test.cjs
+++ b/tests/sdw_batch.test.cjs
@@ -577,9 +577,13 @@ test('skip: resume re-checks the registry before delegating a pending item', ()
     }));
     assert.equal(paused, 4);
 
+    // The pending (never-started) item is the one implemented during the
+    // pause; the paused item's own registry row stays pending, so its
+    // recorded run resumes. A paused run whose registry row already reads
+    // completed is covered by sdw_batch_resume_reconcile.test.cjs.
     writeRegistry(root, [
-      { prefix: '00001', slug: '00001-alpha', status: 'completed' },
-      { prefix: '00002', slug: '00002-beta', status: 'pending' }
+      { prefix: '00001', slug: '00001-alpha', status: 'pending' },
+      { prefix: '00002', slug: '00002-beta', status: 'completed' }
     ]);
     const calls = [];
     const { result: resumed } = captureLogs(() => queue.resumeBatch(undefined, {
@@ -587,15 +591,17 @@ test('skip: resume re-checks the registry before delegating a pending item', ()
       noSync: true,
       _invoke: ({ runId, specPath }) => {
         calls.push(specPath);
-        writeState(root, runId, 'completed', { deliveryCommit: 'beta-done' });
+        writeState(root, runId, 'completed', { deliveryCommit: 'alpha-done' });
         return 0;
       }
     }));
 
     assert.equal(resumed, 0);
-    assert.equal(calls.length, 1, 'the item implemented during the pause is skipped');
+    assert.equal(calls.length, 1, 'the pending item implemented during the pause is skipped');
+    assert.ok(calls[0].includes('alpha'), 'the paused run is resumed, not the skipped pending item');
     const manifest = queue.loadManifest(queue.loadConfig(root));
-    assert.equal(manifest.queue[0].status, 'already_implemented');
+    assert.equal(manifest.queue[0].status, 'completed');
+    assert.equal(manifest.queue[1].status, 'already_implemented');
   } finally {
     fs.rmSync(root, { recursive: true, force: true });
   }
diff --git a/tests/sdw_batch_resume_reconcile.test.cjs b/tests/sdw_batch_resume_reconcile.test.cjs
new file mode 100644
index 0000000..2c268d9
--- /dev/null
+++ b/tests/sdw_batch_resume_reconcile.test.cjs
@@ -0,0 +1,301 @@
+'use strict';
+
+// RETRO-001 (issue #145): batch resume must reconcile a paused/in-progress
+// recorded run before applying the already-implemented registry skip.
+// Step 6 writes the registry row to `completed` before Step 8 runs, so a
+// run paused after Step 6 (Step 7 judgment pause) must still be delegated
+// through `sdw-run resume` on batch resume; it must never be skipped past
+// delivery as `already_implemented`. The registry skip applies only to
+// items with no open run.
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const fs = require('fs');
+const path = require('path');
+const os = require('os');
+
+const queue = require('../skills/sdw-batch/scripts/batch_queue.cjs');
+
+function writeSpec(root, name, slug) {
+  const specsDir = path.join(root, '.sdw', 'specs');
+  fs.mkdirSync(specsDir, { recursive: true });
+  const file = path.join(specsDir, name);
+  fs.writeFileSync(file, `---\nslug: ${slug}\ntitle: "${slug}"\n---\n# ${slug}\n\n## Acceptance Criteria\n\n- AC1: The system shall exist.\n`, 'utf8');
+  return file;
+}
+
+function writeState(root, runId, status, extra = {}) {
+  const stateDir = path.join(root, '.sdw', 'state');
+  fs.mkdirSync(stateDir, { recursive: true });
+  fs.writeFileSync(path.join(stateDir, `${runId}.state.json`), JSON.stringify({
+    runId,
+    status,
+    specSlug: 'fixture',
+    deliveryCommit: extra.deliveryCommit || null,
+    branch: extra.branch || 'develop'
+  }, null, 2), 'utf8');
+}
+
+function setup() {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-resume-'));
+  const alpha = writeSpec(root, '00001-alpha.md', '00001-alpha');
+  const beta = writeSpec(root, '00002-beta.md', '00002-beta');
+  return { root, specs: [alpha, beta] };
+}
+
+function writeRegistry(root, rows) {
+  const specsDir = path.join(root, '.sdw', 'specs');
+  fs.mkdirSync(specsDir, { recursive: true });
+  const lines = [
+    '# Specification Index',
+    '',
+    '| Prefix | Slug | Title | Status | Source | Spec Date | Validation | Archival Date |',
+    '|---|---|---|---|---|---|---|---|',
+    ...rows.map(row => `| ${row.prefix} | ${row.slug} | ${row.title || row.slug} | ${row.status} | local | 2026-10-21 | PASS | - |`),
+    ''
+  ];
+  fs.writeFileSync(path.join(specsDir, 'index.specs.md'), lines.join('\n'), 'utf8');
+}
+
+function captureLogs(fn) {
+  const logs = [];
+  const original = console.log;
+  console.log = (...args) => logs.push(args.join(' '));
+  try {
+    return { result: fn(), logs };
+  } finally {
+    console.log = original;
+  }
+}
+
+// Drives the real sequence: the first run pauses at judgment (exit 5) after
+// Step 6 has already synced the registry, then the registry row for the
+// paused spec reads `completed` when the batch is resumed.
+function pauseAtJudgment(root, specs) {
+  const { result } = captureLogs(() => queue.runBatch(specs, {
+    root,
+    noSync: true,
+    _invoke: ({ runId }) => { writeState(root, runId, 'paused'); return 5; }
+  }));
+  assert.equal(result, 5, 'the initial run pauses at judgment');
+  const manifest = queue.loadManifest(queue.loadConfig(root));
+  assert.equal(manifest.queue[0].status, 'awaiting_judgment');
+  assert.ok(manifest.queue[0].runId, 'the paused item records its run id');
+  return manifest;
+}
+
+test('resume: a judgment-paused run is resumed before the registry skip, even when the registry already reads completed', () => {
+  const { root, specs } = setup();
+  try {
+    const paused = pauseAtJudgment(root, specs);
+    const firstRunId = paused.queue[0].runId;
+
+    // Step 6 delivery sync: the registry now marks alpha completed, even
+    // though Step 8 (delivery) has not run yet.
+    writeRegistry(root, [
+      { prefix: '00001', slug: '00001-alpha', status: 'completed' },
+      { prefix: '00002', slug: '00002-beta', status: 'pending' }
+    ]);
+
+    const calls = [];
+    const { result } = captureLogs(() => queue.resumeBatch(paused.batchId, {
+      root,
+      noSync: true,
+      _invoke: ({ runId, resume }) => {
+        calls.push({ runId, resume });
+        if (runId === firstRunId) {
+          // Simulates Step 8 executing on resume.
+          writeState(root, runId, 'completed', { deliveryCommit: 'step8-done' });
+          return 0;
+        }
+        writeState(root, runId, 'paused');
+        return 4;
+      }
+    }));
+
+    assert.equal(result, 4, 'the queue advances past alpha and pauses on beta');
+    assert.deepEqual(calls[0], { runId: firstRunId, resume: true },
+      'the paused run is delegated through sdw-run resume with its recorded id, not skipped');
+
+    const manifest = queue.loadManifest(queue.loadConfig(root), paused.batchId);
+    assert.equal(manifest.queue[0].status, 'completed',
+      'a run reconciled past delivery completes; it is never already_implemented');
+    assert.notEqual(manifest.queue[0].status, 'already_implemented');
+    assert.equal(manifest.queue[0].runId, firstRunId);
+    assert.equal(manifest.queue[0].deliveryCommit, 'step8-done');
+    assert.equal(manifest.queue[1].status, 'awaiting_implementation');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('resume: a paused run that pauses again on resume stays paused and blocks the next item', () => {
+  const { root, specs } = setup();
+  try {
+    const paused = pauseAtJudgment(root, specs);
+    const firstRunId = paused.queue[0].runId;
+
+    writeRegistry(root, [
+      { prefix: '00001', slug: '00001-alpha', status: 'completed' },
+      { prefix: '00002', slug: '00002-beta', status: 'pending' }
+    ]);
+
+    const calls = [];
+    const { result } = captureLogs(() => queue.resumeBatch(paused.batchId, {
+      root,
+      noSync: true,
+      _invoke: ({ runId, resume }) => {
+        calls.push({ runId, resume });
+        writeState(root, runId, 'paused');
+        return 5;
+      }
+    }));
+
+    assert.equal(result, 5, 'the re-paused run pauses the queue again');
+    assert.deepEqual(calls, [{ runId: firstRunId, resume: true }],
+      'only the paused run is delegated; the next item is not reached');
+
+    const manifest = queue.loadManifest(queue.loadConfig(root), paused.batchId);
+    assert.equal(manifest.status, 'paused');
+    assert.equal(manifest.queue[0].status, 'awaiting_judgment',
+      'a still-paused run is never skipped past delivery as already_implemented');
+    assert.equal(manifest.queue[0].runId, firstRunId);
+    assert.equal(manifest.queue[1].status, 'pending');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('resume: an in_progress run is resumed before the registry skip', () => {
+  const { root, specs } = setup();
+  try {
+    const config = queue.loadConfig(root);
+    const manifest = queue.createManifest({ specs, options: { batchId: 'batch-manual' }, config });
+    manifest.status = 'paused';
+    manifest.queue[0].status = 'in_progress';
+    manifest.queue[0].runId = 'run-open';
+    queue.saveManifest(config, manifest);
+    writeState(root, 'run-open', 'in_progress');
+    writeRegistry(root, [
+      { prefix: '00001', slug: '00001-alpha', status: 'archived' },
+      { prefix: '00002', slug: '00002-beta', status: 'pending' }
+    ]);
+
+    const calls = [];
+    const { result } = captureLogs(() => queue.resumeBatch('batch-manual', {
+      root,
+      noSync: true,
+      _invoke: ({ runId, resume }) => {
+        calls.push({ runId, resume });
+        if (runId === 'run-open') {
+          writeState(root, runId, 'completed', { deliveryCommit: 'open-done' });
+          return 0;
+        }
+        writeState(root, runId, 'paused');
+        return 4;
+      }
+    }));
+
+    assert.equal(result, 4);
+    assert.deepEqual(calls[0], { runId: 'run-open', resume: true },
+      'an in_progress recorded run resumes before any registry skip is applied');
+
+    const updated = queue.loadManifest(config, 'batch-manual');
+    assert.equal(updated.queue[0].status, 'completed');
+    assert.notEqual(updated.queue[0].status, 'already_implemented');
+    assert.equal(updated.queue[0].deliveryCommit, 'open-done');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('resume: a completed run state is reconciled before the registry skip, without re-execution', () => {
+  const { root, specs } = setup();
+  try {
+    const config = queue.loadConfig(root);
+    const manifest = queue.createManifest({ specs, options: { batchId: 'batch-manual' }, config });
+    manifest.status = 'paused';
+    manifest.queue[0].status = 'awaiting_judgment';
+    manifest.queue[0].runId = 'run-done';
+    queue.saveManifest(config, manifest);
+    writeState(root, 'run-done', 'completed', { deliveryCommit: 'done-123' });
+    writeRegistry(root, [
+      { prefix: '00001', slug: '00001-alpha', status: 'completed' },
+      { prefix: '00002', slug: '00002-beta', status: 'pending' }
+    ]);
+
+    const invoked = [];
+    const { result } = captureLogs(() => queue.resumeBatch('batch-manual', {
+      root,
+      noSync: true,
+      _invoke: ({ runId }) => {
+        invoked.push(runId);
+        writeState(root, runId, 'paused');
+        return 4;
+      }
+    }));
+
+    assert.equal(result, 4, 'the queue advances to the second item and pauses there');
+    assert.ok(!invoked.includes('run-done'), 'the completed run is reconciled, not delegated again');
+
+    const updated = queue.loadManifest(config, 'batch-manual');
+    assert.equal(updated.queue[0].status, 'completed',
+      'a completed recorded run reconciles to completed, not already_implemented');
+    assert.equal(updated.queue[0].deliveryCommit, 'done-123');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('resume: a registry-completed item with no open run is still skipped', () => {
+  const { root, specs } = setup();
+  try {
+    const config = queue.loadConfig(root);
+    const manifest = queue.createManifest({ specs, options: { batchId: 'batch-manual' }, config });
+    manifest.status = 'paused';
+    queue.saveManifest(config, manifest);
+    // No runId and no run state for alpha: there is no open run to reconcile.
+    writeRegistry(root, [
+      { prefix: '00001', slug: '00001-alpha', status: 'completed' },
+      { prefix: '00002', slug: '00002-beta', status: 'pending' }
+    ]);
+
+    const calls = [];
+    const { result } = captureLogs(() => queue.resumeBatch('batch-manual', {
+      root,
+      noSync: true,
+      _invoke: ({ runId, specPath, resume }) => {
+        calls.push({ runId, specPath, resume });
+        writeState(root, runId, 'completed', { deliveryCommit: 'beta-done' });
+        return 0;
+      }
+    }));
+
+    assert.equal(result, 0);
+    assert.equal(calls.length, 1, 'only the pending item with no registry completion is delegated');
+    assert.ok(calls[0].specPath.includes('beta'), 'alpha is skipped, beta is delegated');
+
+    const updated = queue.loadManifest(config, 'batch-manual');
+    assert.equal(updated.queue[0].status, 'already_implemented');
+    assert.match(updated.queue[0].skipReason, /already implemented/);
+    assert.equal(updated.queue[1].status, 'completed');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('resume: an unknown batch id is rejected without delegating anything', () => {
+  const { root } = setup();
+  try {
+    let invoked = false;
+    const code = queue.resumeBatch('batch-does-not-exist', {
+      root,
+      noSync: true,
+      _invoke: () => { invoked = true; return 0; }
+    });
+    assert.equal(code, 1);
+    assert.equal(invoked, false, 'no delegation happens for a missing manifest');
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
