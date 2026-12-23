# Conformance judge — 00163-us-241-feat-sdw-batch-queue-table-shows

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (7)
- AC1: While a batch item is executing, the system shall show its start timestamp and its running elapsed wall-clock time, computed at render time from the injected now, in `sdw-batch status`.
- AC2: When an item completes or fails, the system shall show its start timestamp, end timestamp, and total elapsed wall-clock time, and for a pending item the system shall show `-` in the start, end, and elapsed columns.
- AC3: The queue header shall show the batch start time and, for a non-terminal queue, the total elapsed time, or for a terminal queue, the end time plus the total elapsed time.
- AC4: The system shall render durations human-readably as `Ns` under a minute, `NmNNs` under an hour, and `NhNNm` from an hour upward instead of raw seconds.
- AC5: Where a manifest carries no timing fields, the system shall render elapsed from the recorded `durationMs` with `-` timestamps and shall not require a manifest migration.
- AC6: When an item is first delegated, the system shall stamp its start timestamp once and preserve it across pause and resume, and status rendering shall never write to the manifest.
- AC7: Where `--json` is passed to `sdw-batch status`, the system shall print the raw manifest unchanged, including the new timestamp fields.

## Code diff (3 file(s), 62570 byte(s))

### Touched files
- skills/sdw-batch/scripts/batch_queue.cjs
- skills/sdw-batch/scripts/sdw_batch.cjs
- tests/sdw_batch.test.cjs

```diff
diff --git a/skills/sdw-batch/scripts/batch_queue.cjs b/skills/sdw-batch/scripts/batch_queue.cjs
index d4ff041..7e23344 100644
--- a/skills/sdw-batch/scripts/batch_queue.cjs
+++ b/skills/sdw-batch/scripts/batch_queue.cjs
@@ -246,6 +246,8 @@ function createManifest({ specs, options, config }) {
       deliveryCommit: null,
       branch: null,
       durationMs: null,
+      startedAt: null,
+      endedAt: null,
       error: null
     };
   });
@@ -253,6 +255,8 @@ function createManifest({ specs, options, config }) {
   const manifest = {
     batchId,
     createdAt: now,
+    startedAt: now,
+    endedAt: null,
     updatedAt: now,
     status: 'in_progress',
     policy: {
@@ -282,14 +286,16 @@ function saveManifest(config, manifest) {
   return manifest;
 }
 
-function loadManifest(config, batchId) {
+// Resolve the manifest file shared by the parsed and raw loads so that
+// `status --json` can print the stored bytes exactly as written.
+function findManifestFile(config, batchId) {
   const stateDir = runStateDir(config);
   if (batchId) {
     const clean = String(batchId).replace(/^batch-/, '');
     const direct = path.join(stateDir, `batch-${clean}.json`);
-    if (fs.existsSync(direct)) return JSON.parse(fs.readFileSync(direct, 'utf8'));
+    if (fs.existsSync(direct)) return direct;
     const alt = path.join(stateDir, `${batchId}.json`);
-    if (fs.existsSync(alt)) return JSON.parse(fs.readFileSync(alt, 'utf8'));
+    if (fs.existsSync(alt)) return alt;
     return null;
   }
   const files = fs.readdirSync(stateDir)
@@ -297,7 +303,17 @@ function loadManifest(config, batchId) {
     .map(name => ({ name, mtimeMs: fs.statSync(path.join(stateDir, name)).mtimeMs }))
     .sort((a, b) => b.mtimeMs - a.mtimeMs);
   if (files.length === 0) return null;
-  return JSON.parse(fs.readFileSync(path.join(stateDir, files[0].name), 'utf8'));
+  return path.join(stateDir, files[0].name);
+}
+
+function loadManifestRaw(config, batchId) {
+  const file = findManifestFile(config, batchId);
+  return file ? fs.readFileSync(file, 'utf8') : null;
+}
+
+function loadManifest(config, batchId) {
+  const raw = loadManifestRaw(config, batchId);
+  return raw === null ? null : JSON.parse(raw);
 }
 
 function readRunState(config, runId) {
@@ -409,6 +425,8 @@ function appendFollowUpQueueEntry(manifest, item, candidate, created, config) {
     spec: normalizePath(path.relative(config.root, absolute)),
     slug: created.slug || inferSlug(absolute),
     status: 'pending',
+    startedAt: null,
+    endedAt: null,
     followUpDepth: 1,
     origin: { candidateId: candidate.id || null, runId: item.runId || null }
   };
@@ -1372,10 +1390,16 @@ function executeQueue(manifest, config, options) {
       if (turboDecision.mode === 'turbo') {
         say(options, `[sdw-batch] Turbo decision for "${item.slug}": ${turboDecision.basis} (ACs ${turboDecision.acCount}, target files ${turboDecision.targetFileCount})`);
       }
+      // Spec 00163 AC6: stamp the item start once at its first delegation
+      // (a resumed or legacy unstamped item keeps/gets exactly one stamp)
+      // and clear any prior end so a re-delegated item shows running.
+      const timingStamped = !item.startedAt || Boolean(item.endedAt);
+      if (!item.startedAt) item.startedAt = new Date(started).toISOString();
+      item.endedAt = null;
       // The digest and any reload record must be persisted before the
       // delegation happens (spec 00113 AC1-AC3); a resumed item keeps the
       // record it was first delegated with.
-      if (recordHarnessAtDelegation({ config, manifest, item, index: i, options }) || turboDecisionNew) {
+      if (recordHarnessAtDelegation({ config, manifest, item, index: i, options }) || turboDecisionNew || timingStamped) {
         saveManifest(config, manifest);
       }
       const turboLimits = guardrailLimitsFromPolicy(manifest.policy);
@@ -1648,10 +1672,38 @@ function truncateSpec(value) {
 
 function formatDurationMs(durationMs) {
   if (durationMs === null || durationMs === undefined || !Number.isFinite(Number(durationMs))) return '-';
-  return `${(Number(durationMs) / 1000).toFixed(1)}s`;
+  const totalSeconds = Math.floor(Math.max(0, Number(durationMs)) / 1000);
+  if (totalSeconds < 60) return `${totalSeconds}s`;
+  const pad2 = value => String(value).padStart(2, '0');
+  if (totalSeconds < 3600) return `${Math.floor(totalSeconds / 60)}m${pad2(totalSeconds % 60)}s`;
+  return `${Math.floor(totalSeconds / 3600)}h${pad2(Math.floor(totalSeconds / 60) % 60)}m`;
+}
+
+function legacyTimingOf(item) {
+  const durationMs = item ? item.durationMs : undefined;
+  const ms = Number(durationMs);
+  const elapsed = durationMs !== null && durationMs !== undefined
+    && Number.isFinite(ms) && ms >= 0
+    ? formatDurationMs(ms)
+    : '-';
+  return { start: '-', end: '-', elapsed };
+}
+
+function parseTimestampMs(value) {
+  if (value === null || value === undefined || value === '') return null;
+  const ms = value instanceof Date ? value.getTime()
+    : typeof value === 'number' ? value
+    : Date.parse(value);
+  return Number.isFinite(ms) ? ms : null;
 }
 
-function formatStatus(manifest) {
+function formatTimestampMs(ms) {
+  const d = new Date(ms);
+  const pad2 = value => String(value).padStart(2, '0');
+  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())} ${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}Z`;
+}
+
+function formatStatus(manifest, options = {}) {
   if (!manifest) {
     return ['No batch running', 'Start one with: sdw-batch run <specPath...>'].join('\n');
   }
@@ -1664,6 +1716,7 @@ function formatStatus(manifest) {
   const firstOpenNumber = firstOpen ? itemNumberOf(firstOpen, firstOpenPosition) : null;
   const doneCount = queueItems.filter(isDone).length;
   const slugOf = item => (item && (item.slug || item.spec)) || '-';
+  const now = parseTimestampMs(options && options.now !== undefined && options.now !== null ? options.now : Date.now()) ?? Date.now();
 
   let header;
   if (manifest.status === 'paused') {
@@ -1702,13 +1755,35 @@ function formatStatus(manifest) {
       const prState = rawState ? String(rawState).trim().toUpperCase() : '';
       pr = prState ? `#${prNumber} ${prState}` : `#${prNumber}`;
     }
+    const startMs = parseTimestampMs(item && item.startedAt);
+    const endMs = parseTimestampMs(item && item.endedAt);
+    let start = '-';
+    let end = '-';
+    let elapsed = '-';
+    if (startMs !== null) {
+      start = formatTimestampMs(startMs);
+      if (endMs !== null) {
+        end = formatTimestampMs(endMs);
+        elapsed = formatDurationMs(endMs - startMs);
+      } else {
+        end = 'running';
+        elapsed = formatDurationMs(now - startMs);
+      }
+    } else {
+      const legacy = legacyTimingOf(item);
+      start = legacy.start;
+      end = legacy.end;
+      elapsed = legacy.elapsed;
+    }
     return {
       index: String(itemNumberOf(item, position)),
       spec: truncateSpec(slugOf(item)),
       status: String((item && item.status) || 'unknown'),
       mode,
       pr,
-      duration: formatDurationMs(item && item.durationMs)
+      start,
+      end,
+      elapsed
     };
   });
   const widths = {
@@ -1717,19 +1792,41 @@ function formatStatus(manifest) {
     status: Math.max('Status'.length, ...rows.map(row => row.status.length)),
     mode: Math.max('Mode'.length, ...rows.map(row => row.mode.length)),
     pr: Math.max('PR'.length, ...rows.map(row => row.pr.length)),
-    duration: Math.max('Duration'.length, ...rows.map(row => row.duration.length))
+    start: Math.max('Start'.length, ...rows.map(row => row.start.length)),
+    end: Math.max('End'.length, ...rows.map(row => row.end.length)),
+    elapsed: Math.max('Elapsed'.length, ...rows.map(row => row.elapsed.length))
   };
+  const queueStartMs = parseTimestampMs(manifest.startedAt) ?? parseTimestampMs(manifest.createdAt);
+  const queueEndMs = parseTimestampMs(manifest.endedAt);
+  const queueStarted = queueStartMs !== null ? formatTimestampMs(queueStartMs) : '-';
+  const isTerminalQueue = manifest.status === 'completed' || manifest.status === 'completed_with_errors';
+  let queueTiming;
+  if (isTerminalQueue) {
+    const queueEnded = queueEndMs !== null ? formatTimestampMs(queueEndMs) : '-';
+    const queueElapsed = queueStartMs !== null && queueEndMs !== null
+      ? formatDurationMs(queueEndMs - queueStartMs)
+      : '-';
+    queueTiming = `Started: ${queueStarted}   Ended: ${queueEnded}   Elapsed: ${queueElapsed}`;
+  } else {
+    const queueElapsed = queueStartMs !== null ? formatDurationMs(now - queueStartMs) : '-';
+    const queueLabel = manifest.status === 'paused' ? 'paused'
+      : manifest.status === 'halted' ? 'halted' : 'running';
+    queueTiming = `Started: ${queueStarted}   Elapsed: ${queueElapsed}   (queue ${queueLabel})`;
+  }
   const pad = (value, width) => String(value).padEnd(width);
   const lines = [
     `Batch ID: ${manifest.batchId}`,
     `Status:   ${manifest.status}`,
+    queueTiming,
     [
       pad('#', widths.index),
       pad('Spec', widths.spec),
       pad('Status', widths.status),
       pad('Mode', widths.mode),
       pad('PR', widths.pr),
-      'Duration'
+      pad('Start', widths.start),
+      pad('End', widths.end),
+      'Elapsed'
     ].join(' | '),
     [
       '-'.repeat(widths.index),
@@ -1737,7 +1834,9 @@ function formatStatus(manifest) {
       '-'.repeat(widths.status),
       '-'.repeat(widths.mode),
       '-'.repeat(widths.pr),
-      '-'.repeat(widths.duration)
+      '-'.repeat(widths.start),
+      '-'.repeat(widths.end),
+      '-'.repeat(widths.elapsed)
     ].join('-+-')
   ];
   for (const row of rows) {
@@ -1747,7 +1846,9 @@ function formatStatus(manifest) {
       pad(row.status, widths.status),
       pad(row.mode, widths.mode),
       pad(row.pr, widths.pr),
-      row.duration
+      pad(row.start, widths.start),
+      pad(row.end, widths.end),
+      row.elapsed
     ].join(' | '));
   }
   // State sentence after the table: the first line naming an item status stays
@@ -1768,6 +1869,7 @@ module.exports = {
   isMergedPr,
   loadConfig,
   loadManifest,
+  loadManifestRaw,
   manifestFilePath,
   observePullRequest,
   printSummary,
diff --git a/skills/sdw-batch/scripts/sdw_batch.cjs b/skills/sdw-batch/scripts/sdw_batch.cjs
index 7d9f8ad..d9c8aa4 100644
--- a/skills/sdw-batch/scripts/sdw_batch.cjs
+++ b/skills/sdw-batch/scripts/sdw_batch.cjs
@@ -22,7 +22,7 @@ Options:
   --turbo                 Force every item onto the sdw-run turbo short path (overrides turboBatch config)
   --no-sync               Skip sdw-spec sync after a completed specification
   --dry-run               Validate the specification list and print the plan only
-  --json                  Print the manifest as JSON
+  --json                  Print the raw manifest file unchanged as JSON
   -h, --help              Show this help`;
 
 function parseArgs(argv) {
@@ -85,6 +85,21 @@ function main(argv) {
         return queue.resumeBatch(options.batchId, options);
       case 'status': {
         const config = queue.loadConfig(options.root);
+        if (options.json) {
+          const raw = queue.loadManifestRaw(config, options.batchId);
+          if (raw === null) {
+            if (options.batchId) {
+              console.error(`Error: No batch manifest found for batch "${options.batchId}".`);
+              return 1;
+            }
+            console.log('No batch running');
+            console.log('Start one with: sdw-batch run <specPath...>');
+            return 0;
+          }
+          JSON.parse(raw);
+          console.log(raw.endsWith('\n') ? raw.slice(0, -1) : raw);
+          return 0;
+        }
         const manifest = queue.loadManifest(config, options.batchId);
         if (!manifest) {
           if (options.batchId) {
@@ -95,7 +110,7 @@ function main(argv) {
           console.log('Start one with: sdw-batch run <specPath...>');
           return 0;
         }
-        console.log(options.json ? JSON.stringify(manifest, null, 2) : queue.formatStatus(manifest));
+        console.log(queue.formatStatus(manifest));
         return 0;
       }
       default:
diff --git a/tests/sdw_batch.test.cjs b/tests/sdw_batch.test.cjs
index 0f9d04e..6e997c9 100644
--- a/tests/sdw_batch.test.cjs
+++ b/tests/sdw_batch.test.cjs
@@ -114,7 +114,7 @@ test('run: delegates every item to one single-spec run and completes the queue',
     assert.equal(manifest.queue[1].deliveryCommit, 'commit-2');
 
     const output = logs.join('\n');
-    assert.match(output, /#\s*\|\s*Spec\s*\|\s*Status\s*\|\s*Mode\s*\|\s*PR\s*\|\s*Duration/, 'unified closing table is printed');
+    assert.match(output, /#\s*\|\s*Spec\s*\|\s*Status\s*\|\s*Mode\s*\|\s*PR\s*\|\s*Start\s*\|\s*End\s*\|\s*Elapsed/, 'unified closing table is printed');
     assert.ok(output.includes('00001-alpha') && output.includes('00002-beta'), 'summary names both items');
   } finally {
     fs.rmSync(root, { recursive: true, force: true });
@@ -666,7 +666,7 @@ test('00146 AC1: status without an id auto-selects the newest paused batch and p
     // Newest-by-mtime auto-selection: the fresh batch id must be shown.
     assert.ok(out.includes(fresh.manifest.batchId), `expected newest batch id in output, got:\n${out}`);
     // Aligned table column vocabulary from the spec.
-    for (const col of ['#', 'Spec', 'Status', 'Mode', 'PR', 'Duration']) {
+    for (const col of ['#', 'Spec', 'Status', 'Mode', 'PR', 'Start', 'End', 'Elapsed']) {
       assert.ok(out.includes(col), `expected column ${col} in output, got:\n${out}`);
     }
     // Paused header names the item position and the exact resume command.
@@ -777,7 +777,7 @@ test('00146 AC5: status while a batch/run is in flight writes neither the manife
 // call outside `status`), printSummary uses its own legacy format, and
 // transition renders have no best-effort guard by design.
 
-const NEW_QUEUE_HEADER_RE = /#\s*\|\s*Spec\s*\|\s*Status\s*\|\s*Mode\s*\|\s*PR\s*\|\s*Duration/;
+const NEW_QUEUE_HEADER_RE = /#\s*\|\s*Spec\s*\|\s*Status\s*\|\s*Mode\s*\|\s*PR\s*\|\s*Start\s*\|\s*End\s*\|\s*Elapsed/;
 
 function rowFor(output, slug, fragment) {
   const line = output.split('\n').find(entry => entry.includes(slug) && (!fragment || entry.includes(fragment)));
@@ -1271,8 +1271,8 @@ test('00146 AC12: the human table derives aligned columns from existing item fie
     assert.deepEqual(pipePositions(row), expected, `columns must align:\n${lines[headerIdx]}\n${row}`);
   }
   const cells = row => row.split('|').map(cell => cell.trim());
-  assert.deepEqual(cells(rowLines[0]).slice(0, 6), ['1', '00001-alpha', 'completed', 'turbo:config-auto', '#12 OPEN', '2.5s']);
-  assert.deepEqual(cells(rowLines[1]).slice(0, 6), ['2', '00002-beta', 'pending', '-', '-', '-']);
+  assert.deepEqual(cells(rowLines[0]).slice(0, 8), ['1', '00001-alpha', 'completed', 'turbo:config-auto', '#12 OPEN', '-', '-', '2s']);
+  assert.deepEqual(cells(rowLines[1]).slice(0, 8), ['2', '00002-beta', 'pending', '-', '-', '-', '-', '-']);
 });
 
 test('00146 AC13: a slug past the bounded Spec width truncates with an ellipsis while --json keeps exact data (consumer: --json machine reader)', () => {
@@ -1297,7 +1297,7 @@ test('00146 AC13: a slug past the bounded Spec width truncates with an ellipsis
   }
 });
 
-test('00146 AC14: missing PR text or durationMs renders exactly "-" in the PR and Duration cells', () => {
+test('00146 AC14: missing PR text or durationMs renders exactly "-" in the PR and Elapsed cells', () => {
   const manifest = {
     batchId: 'batch-ac14',
     status: 'in_progress',
@@ -1313,12 +1313,14 @@ test('00146 AC14: missing PR text or durationMs renders exactly "-" in the PR an
   const cells = slug => rowFor(output, slug).split('|').map(cell => cell.trim());
   // Exact fallback pins: the cell is "-", not merely the absence of data.
   assert.equal(cells('00001-alpha')[4], '-', 'missing PR text renders exactly "-"');
-  assert.equal(cells('00001-alpha')[5], '-', 'missing durationMs renders exactly "-"');
+  assert.equal(cells('00001-alpha')[7], '-', 'missing durationMs renders exactly "-" in Elapsed');
   assert.equal(cells('00001-alpha')[3], '-', 'missing modeDecision renders exactly "-"');
   assert.equal(cells('00002-beta')[4], '-', 'missing PR text renders exactly "-"');
-  assert.equal(cells('00002-beta')[5], '-', 'null durationMs renders exactly "-"');
+  assert.equal(cells('00002-beta')[7], '-', 'null durationMs renders exactly "-" in Elapsed');
   assert.equal(cells('00003-gamma')[4], '#7', 'a PR number without state renders the bare number');
-  assert.equal(cells('00003-gamma')[5], '1.5s', 'a recorded durationMs renders humanized');
+  assert.equal(cells('00003-gamma')[5], '-', 'a legacy item without stamps renders "-" Start');
+  assert.equal(cells('00003-gamma')[6], '-', 'a legacy item without stamps renders "-" End');
+  assert.equal(cells('00003-gamma')[7], '1s', 'a recorded durationMs renders humanized in Elapsed');
 });
 
 test('00146 AC15: the header state sentence derives paused, in-progress, halted, completed, and completed-with-errors wording from status and the first non-completed item', () => {
@@ -1462,7 +1464,7 @@ test('00146 AC16: formatStatus renders the default table for an awaiting_merge i
   // Missing modeDecision/durationMs pin the exact "-" fallback cell.
   const pendingRow = rowFor(queue.formatStatus(cases[0].manifest), '00002-beta').split('|').map(cell => cell.trim());
   assert.equal(pendingRow[3], '-', 'missing modeDecision renders exactly "-"');
-  assert.equal(pendingRow[5], '-', 'missing durationMs renders exactly "-"');
+  assert.equal(pendingRow[7], '-', 'missing durationMs renders exactly "-" in Elapsed');
 });
 
 test('00146 AC17: sdw-batch SKILL.md documents the queue table, the no-batch exit-0 behavior, and --json as the machine path', () => {
@@ -1487,3 +1489,822 @@ test('00146 AC17: batch_protocol.md documents the queue table, the no-batch exit
   assert.ok(doc.includes('--json'), 'expected batch_protocol.md to document --json as the machine path');
   assert.match(doc, /machine/, 'expected batch_protocol.md to name --json as the machine path');
 });
+
+// 00163 (issue #241) Task 1 (AC1-AC2): per-item Start / End / Elapsed timing in
+// `sdw-batch status`. TDD-red by design: the current renderer still emits one
+// Duration column from durationMs and ignores the injected `now`, so every test
+// below fails until the timestamp fields and timing renderer land. AC3-AC7
+// (queue header, human-duration unit coverage, legacy fallback, stamping
+// purity, --json) are owned by other tasks and are deliberately not asserted.
+
+const TIMING_HEADER_RE = /#\s*\|\s*Spec\s*\|\s*Status\s*\|\s*Mode\s*\|\s*PR\s*\|\s*Start\s*\|\s*End\s*\|\s*Elapsed/;
+
+function minuteStamp(ms) {
+  const d = new Date(ms);
+  const pad = n => String(n).padStart(2, '0');
+  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}Z`;
+}
+
+function timingCells(output, slug) {
+  const lines = output.split('\n');
+  const headerIndex = lines.findIndex(line => TIMING_HEADER_RE.test(line));
+  assert.ok(headerIndex >= 0, `expected a Start/End/Elapsed table header, got:\n${output}`);
+  const headers = lines[headerIndex].split('|').map(cell => cell.trim());
+  const indexOf = name => {
+    const index = headers.indexOf(name);
+    assert.ok(index >= 0, `expected a ${name} column, got:\n${lines[headerIndex]}`);
+    return index;
+  };
+  const startIndex = indexOf('Start');
+  const endIndex = indexOf('End');
+  const elapsedIndex = indexOf('Elapsed');
+  const row = lines.find(line => line.split('|').some(cell => cell.includes(slug)));
+  assert.ok(row, `expected a row for ${slug}, got:\n${output}`);
+  const cells = row.split('|').map(cell => cell.trim());
+  return { start: cells[startIndex], end: cells[endIndex], elapsed: cells[elapsedIndex] };
+}
+
+function timingItem(index, slug, status, extra = {}) {
+  return { index, slug, spec: `${slug}.md`, status, runId: `run-${index + 1}`, ...extra };
+}
+
+test('00163 AC1: an executing item shows its start stamp and running elapsed computed from the injected now', () => {
+  const startedAt = '2026-12-15T08:46:00.000Z';
+  const manifest = {
+    batchId: 'batch-ac1-exec', status: 'in_progress', total: 1, currentIndex: 0,
+    queue: [timingItem(0, '00001-alpha', 'awaiting_implementation', { startedAt, endedAt: null })]
+  };
+  const at = offsetMs => queue.formatStatus(manifest, { now: Date.parse(startedAt) + offsetMs });
+
+  assert.deepEqual(timingCells(at(42_000), '00001-alpha'),
+    { start: '2026-12-15 08:46Z', end: 'running', elapsed: '42s' });
+  assert.deepEqual(timingCells(at(12 * 60_000 + 20_000), '00001-alpha'),
+    { start: '2026-12-15 08:46Z', end: 'running', elapsed: '12m20s' });
+  assert.deepEqual(timingCells(at(7 * 60 * 60_000 + 58 * 60_000), '00001-alpha'),
+    { start: '2026-12-15 08:46Z', end: 'running', elapsed: '7h58m' });
+});
+
+test('00163 AC1 adversarial: a paused-for-hours item keeps running elapsed and a later render grows it', () => {
+  const startedAt = '2026-12-15T08:46:00.000Z';
+  const manifest = {
+    batchId: 'batch-ac1-paused', status: 'paused', total: 2, currentIndex: 0,
+    queue: [
+      timingItem(0, '00001-alpha', 'awaiting_implementation', { startedAt, endedAt: null }),
+      timingItem(1, '00002-beta', 'pending')
+    ]
+  };
+  const first = timingCells(
+    queue.formatStatus(manifest, { now: Date.parse(startedAt) + 7 * 60 * 60_000 + 58 * 60_000 }),
+    '00001-alpha'
+  );
+  assert.deepEqual(first, { start: '2026-12-15 08:46Z', end: 'running', elapsed: '7h58m' });
+
+  const second = timingCells(
+    queue.formatStatus(manifest, { now: Date.parse(startedAt) + 8 * 60 * 60_000 + 5 * 60_000 }),
+    '00001-alpha'
+  );
+  assert.equal(second.start, first.start, 'the pause does not restamp the start');
+  assert.equal(second.elapsed, '8h05m', 'elapsed is recomputed at render time and the pause does not reset it');
+});
+
+test('00163 AC1 consumer: sdw-batch status prints Start/End/Elapsed for an item started by createManifest', () => {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-163-cli-'));
+  try {
+    const specs = [writeSpec(root, '00001-alpha.md', '00001-alpha')];
+    const config = queue.loadConfig(root);
+    const manifest = queue.createManifest({ specs, options: { batchId: 'batch-163-cli' }, config });
+    const anchor = Date.now();
+    manifest.status = 'in_progress';
+    manifest.queue[0].status = 'awaiting_implementation';
+    manifest.queue[0].startedAt = new Date(anchor - 90_000).toISOString();
+    manifest.queue[0].endedAt = null;
+    queue.saveManifest(config, manifest);
+
+    const { code, out } = captureStatus(['status', '--root', root, '--batch-id', manifest.batchId]);
+    assert.equal(code, 0, `expected status to exit 0, got ${code}: ${out}`);
+    const cells = timingCells(out, '00001-alpha');
+    assert.equal(cells.start, minuteStamp(anchor - 90_000), 'the CLI shows the persisted UTC start stamp');
+    assert.equal(cells.end, 'running', 'an unresolved item with a start stamp shows running');
+    assert.match(cells.elapsed, /^1m3[01]s$/, 'elapsed is the wall-clock time since the start stamp');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00163 AC2: completed and failed items show start, end and total elapsed; a pending item shows "-" in all three columns', () => {
+  const manifest = {
+    batchId: 'batch-ac2', status: 'completed_with_errors', total: 3, currentIndex: 2,
+    queue: [
+      timingItem(0, '00001-alpha', 'completed', { startedAt: '2026-12-15T08:46:00.000Z', endedAt: '2026-12-15T08:58:20.000Z' }),
+      timingItem(1, '00002-beta', 'failed', { startedAt: '2026-12-15T09:00:00.000Z', endedAt: '2026-12-15T10:05:00.000Z', error: 'boom' }),
+      timingItem(2, '00003-gamma', 'pending')
+    ]
+  };
+  const before = JSON.parse(JSON.stringify(manifest));
+  const output = queue.formatStatus(manifest, { now: Date.parse('2026-12-15T12:00:00.000Z') });
+  assert.deepEqual(manifest, before, 'rendering does not write timing fields back to the manifest');
+
+  // A far-later injected now must not change a terminal item's elapsed: it is
+  // the total between its start and end, not now minus start.
+  assert.deepEqual(timingCells(output, '00001-alpha'),
+    { start: '2026-12-15 08:46Z', end: '2026-12-15 08:58Z', elapsed: '12m20s' });
+  assert.deepEqual(timingCells(output, '00002-beta'),
+    { start: '2026-12-15 09:00Z', end: '2026-12-15 10:05Z', elapsed: '1h05m' });
+  assert.deepEqual(timingCells(output, '00003-gamma'),
+    { start: '-', end: '-', elapsed: '-' }, 'a pending item pins the exact "-" fallback in every timing column');
+});
+
+test('00163 AC2 adversarial: a retried failure shows running instead of a stale end, and a failure after completion keeps its total', () => {
+  const startedAt = '2026-12-15T08:46:00.000Z';
+  const retried = {
+    batchId: 'batch-ac2-retry', status: 'in_progress', total: 1, currentIndex: 0,
+    queue: [timingItem(0, '00001-alpha', 'in_progress', { startedAt, endedAt: null, error: 'previous failure' })]
+  };
+  assert.deepEqual(
+    timingCells(queue.formatStatus(retried, { now: Date.parse(startedAt) + 5 * 60_000 + 5_000 }), '00001-alpha'),
+    { start: '2026-12-15 08:46Z', end: 'running', elapsed: '5m05s' },
+    'a failed item re-delegated on resume keeps its start and shows running until the next terminal stamp'
+  );
+
+  const failedAfterSuccess = {
+    batchId: 'batch-ac2-late-failure', status: 'halted', total: 1, currentIndex: 0,
+    queue: [timingItem(0, '00001-beta', 'failed', {
+      startedAt: '2026-12-15T08:46:00.000Z', endedAt: '2026-12-15T08:58:20.000Z', error: 'post-completion failure'
+    })]
+  };
+  assert.deepEqual(
+    timingCells(queue.formatStatus(failedAfterSuccess, { now: Date.parse('2026-12-15T18:00:00.000Z') }), '00001-beta'),
+    { start: '2026-12-15 08:46Z', end: '2026-12-15 08:58Z', elapsed: '12m20s' },
+    'a failure recorded after completion keeps the original start-to-end total'
+  );
+});
+
+// 00163 (issue #241) Task 2 (AC3-AC4): the queue header timing lines and the
+// human-readable duration formatter. TDD-red by design: the renderer emits no
+// Started/Ended/Elapsed queue header today, so every assertion that reads the
+// header fails until the queue timing lines land. AC3 pins the header contract;
+// AC4 pins its Ns/NmNNs/NhNNm values and the exact 0s/- fallbacks. AC1-AC2 and
+// AC5-AC7 remain owned by other tasks and are not claimed here.
+
+function queueTimingLine(output) {
+  const lines = output.split('\n');
+  const statusIndex = lines.findIndex(line => /^Status:\s/.test(line));
+  assert.ok(statusIndex >= 0, `expected a Status: line, got:\n${output}`);
+  const line = lines.slice(statusIndex + 1).find(entry => /^Started:\s/.test(entry));
+  assert.ok(line, `expected a queue Started: timing line after Status:, got:\n${output}`);
+  return line;
+}
+
+// Tolerant of field spacing, strict about each field's value: a timestamp may
+// carry one inner space (YYYY-MM-DD HH:MMZ), so splitting on runs of whitespace
+// alone is not enough.
+function parseQueueTiming(line) {
+  const fields = {};
+  const re = /(Started|Ended|Elapsed):\s*(.*?)(?=\s+(?:Started|Ended|Elapsed):|\s*\(queue\s|\s*$)/g;
+  let match;
+  while ((match = re.exec(line)) !== null) fields[match[1]] = match[2].trim();
+  const label = line.match(/\((queue [^)]*)\)/);
+  fields.label = label ? `(${label[1]})` : null;
+  return fields;
+}
+
+test('00163 AC3: an in-progress queue header shows the batch start and a live elapsed with the running label', () => {
+  const startedMs = Date.parse('2026-12-15T08:46:00.000Z');
+  const stamp = new Date(startedMs).toISOString();
+  const manifest = {
+    batchId: 'batch-ac3-running', status: 'in_progress', total: 1, currentIndex: 0,
+    startedAt: stamp, endedAt: null,
+    queue: [timingItem(0, '00001-alpha', 'in_progress', { startedAt: stamp, endedAt: null })]
+  };
+  const at = offsetMs => parseQueueTiming(queueTimingLine(
+    queue.formatStatus(manifest, { now: startedMs + offsetMs })
+  ));
+
+  const first = at(7 * 60 * 60_000 + 58 * 60_000);
+  assert.equal(first.Started, '2026-12-15 08:46Z', 'the queue start renders as a UTC minute stamp');
+  assert.equal(first.Elapsed, '7h58m', 'a non-terminal queue elapsed is counted from the batch start');
+  assert.equal(first.label, '(queue running)', 'an in-progress queue names its running state');
+  assert.equal(first.Ended, undefined, 'a non-terminal queue header carries no Ended field');
+
+  const later = at(8 * 60 * 60_000 + 5 * 60_000);
+  assert.equal(later.Started, first.Started, 'the batch start does not restamp between renders');
+  assert.equal(later.Elapsed, '8h05m', 'a non-terminal queue elapsed grows with the injected now');
+});
+
+test('00163 AC3: paused and halted queue headers keep counting from the batch start with their own label', () => {
+  const startedMs = Date.parse('2026-12-15T08:46:00.000Z');
+  const stamp = new Date(startedMs).toISOString();
+  for (const [status, label] of [['paused', '(queue paused)'], ['halted', '(queue halted)']]) {
+    const manifest = {
+      batchId: `batch-ac3-${status}`, status, total: 2, currentIndex: 0,
+      startedAt: stamp, endedAt: null,
+      queue: [
+        timingItem(0, '00001-alpha', status === 'halted' ? 'failed' : 'awaiting_implementation', { startedAt: stamp, endedAt: null }),
+        timingItem(1, '00002-beta', 'pending')
+      ]
+    };
+    const timing = parseQueueTiming(queueTimingLine(queue.formatStatus(manifest, {
+      now: startedMs + 7 * 60 * 60_000 + 58 * 60_000
+    })));
+    assert.equal(timing.Started, '2026-12-15 08:46Z');
+    assert.equal(timing.Elapsed, '7h58m', `${status} keeps elapsed from the batch start across the pause`);
+    assert.equal(timing.label, label, `${status} names its own state in the header`);
+  }
+});
+
+test('00163 AC3: a terminal queue header shows the batch end and a fixed elapsed that ignores a later now', () => {
+  const startedMs = Date.parse('2026-12-15T08:46:00.000Z');
+  const endedMs = Date.parse('2026-12-15T16:44:00.000Z');
+  for (const [status, itemStatus] of [['completed', 'completed'], ['completed_with_errors', 'failed']]) {
+    const manifest = {
+      batchId: `batch-ac3-${status}`, status, total: 1, currentIndex: 0,
+      startedAt: new Date(startedMs).toISOString(), endedAt: new Date(endedMs).toISOString(),
+      queue: [timingItem(0, '00001-alpha', itemStatus, {
+        startedAt: new Date(startedMs).toISOString(), endedAt: new Date(endedMs).toISOString()
+      })]
+    };
+    const at = now => parseQueueTiming(queueTimingLine(queue.formatStatus(manifest, { now })));
+    const first = at(endedMs);
+    assert.equal(first.Started, '2026-12-15 08:46Z');
+    assert.equal(first.Ended, '2026-12-15 16:44Z', `${status} shows the batch end stamp`);
+    assert.equal(first.Elapsed, '7h58m', `${status} elapsed is start-to-end`);
+    assert.equal(first.label, null, `${status} has no running/paused/halted label`);
+
+    const muchLater = at(endedMs + 5 * 60 * 60_000);
+    assert.equal(muchLater.Elapsed, '7h58m', 'a terminal queue elapsed never grows with a later now');
+  }
+});
+
+test('00163 AC3 adversarial: a legacy terminal queue without timing fields renders exact "-" fallbacks', () => {
+  const createdAt = '2026-12-15T08:46:00.000Z';
+  const manifest = {
+    batchId: 'batch-ac3-legacy', status: 'completed', total: 2, currentIndex: 1,
+    createdAt,
+    queue: [
+      timingItem(0, '00001-alpha', 'completed', { durationMs: 12_340 }),
+      timingItem(1, '00002-beta', 'completed', { durationMs: 1_500 })
+    ]
+  };
+  const before = JSON.parse(JSON.stringify(manifest));
+  const timing = parseQueueTiming(queueTimingLine(queue.formatStatus(manifest, {
+    now: Date.parse(createdAt) + 9 * 60 * 60_000
+  })));
+  assert.deepEqual(manifest, before, 'rendering a legacy manifest adds no timing fields');
+  assert.equal(timing.Started, minuteStamp(Date.parse(createdAt)), 'legacy queue start falls back to createdAt');
+  assert.equal(timing.Ended, '-', 'a legacy terminal queue pins the exact "-" end fallback');
+  assert.equal(timing.Elapsed, '-', 'legacy terminal elapsed pins "-" instead of now - createdAt');
+});
+
+test('00163 AC3 consumer: sdw-batch status prints the queue timing header after Status (consumer: status case in sdw_batch.cjs)', () => {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-163-ac3-cli-'));
+  try {
+    const specs = [writeSpec(root, '00001-alpha.md', '00001-alpha')];
+    const config = queue.loadConfig(root);
+    const manifest = queue.createManifest({ specs, options: { batchId: 'batch-163-ac3' }, config });
+    const startedMs = Date.now() - (7 * 60 * 60_000 + 58 * 60_000);
+    const stamp = new Date(startedMs).toISOString();
+    manifest.status = 'in_progress';
+    manifest.startedAt = stamp;
+    manifest.endedAt = null;
+    manifest.queue[0].status = 'awaiting_implementation';
+    manifest.queue[0].startedAt = stamp;
+    manifest.queue[0].endedAt = null;
+    queue.saveManifest(config, manifest);
+
+    const { code, out } = captureStatus(['status', '--root', root, '--batch-id', manifest.batchId]);
+    assert.equal(code, 0, `expected status to exit 0, got ${code}: ${out}`);
+    const timing = parseQueueTiming(queueTimingLine(out));
+    assert.equal(timing.Started, minuteStamp(startedMs), 'the CLI shows the persisted UTC queue start');
+    assert.equal(timing.label, '(queue running)');
+    assert.match(timing.Elapsed, /^7h5[89]m$/, 'the CLI queue elapsed spans the wall-clock time since the batch start');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00163 AC3/AC4: a batch paused for hours shows a multi-hour elapsed on both the item and the queue header without resetting', () => {
+  const startedMs = Date.parse('2026-12-15T08:46:00.000Z');
+  const stamp = new Date(startedMs).toISOString();
+  const manifest = {
+    batchId: 'batch-ac3-ac4-pause', status: 'paused', total: 2, currentIndex: 0,
+    startedAt: stamp, endedAt: null,
+    queue: [
+      timingItem(0, '00001-alpha', 'awaiting_implementation', { startedAt: stamp, endedAt: null }),
+      timingItem(1, '00002-beta', 'pending')
+    ]
+  };
+  const render = offsetMs => {
+    const output = queue.formatStatus(manifest, { now: startedMs + offsetMs });
+    return { timing: parseQueueTiming(queueTimingLine(output)), item: timingCells(output, '00001-alpha') };
+  };
+  const first = render(7 * 60 * 60_000 + 58 * 60_000);
+  assert.deepEqual(first.item, { start: '2026-12-15 08:46Z', end: 'running', elapsed: '7h58m' });
+  assert.equal(first.timing.Elapsed, first.item.elapsed, 'the queue header elapsed matches the unresolved item elapsed');
+
+  const second = render(8 * 60 * 60_000 + 5 * 60_000);
+  assert.equal(second.timing.Started, first.timing.Started, 'the pause does not restamp the queue start');
+  assert.equal(second.item.start, first.item.start, 'the pause does not restamp the item start');
+  assert.equal(second.timing.Elapsed, '8h05m', 'the queue elapsed keeps counting across the pause');
+  assert.equal(second.item.elapsed, '8h05m', 'the item elapsed keeps counting across the pause');
+});
+
+test('00163 AC4: the queue header renders elapsed as Ns, NmNNs, and NhNNm instead of raw seconds', () => {
+  const startedMs = Date.parse('2026-12-15T08:46:00.000Z');
+  const stamp = new Date(startedMs).toISOString();
+  const cases = [
+    [42_000, '42s'],
+    [60_000, '1m00s'],
+    [12 * 60_000 + 20_000, '12m20s'],
+    [3_600_000, '1h00m'],
+    [7 * 60 * 60_000 + 58 * 60_000, '7h58m']
+  ];
+  for (const [elapsedMs, expected] of cases) {
+    const manifest = {
+      batchId: 'batch-ac4-header', status: 'in_progress', total: 1, currentIndex: 0,
+      startedAt: stamp, endedAt: null,
+      queue: [timingItem(0, '00001-alpha', 'in_progress', { startedAt: stamp, endedAt: null })]
+    };
+    const output = queue.formatStatus(manifest, { now: startedMs + elapsedMs });
+    const timing = parseQueueTiming(queueTimingLine(output));
+    assert.equal(timing.Elapsed, expected, `queue elapsed ${elapsedMs}ms must render ${expected}, not raw seconds`);
+    assert.ok(!timing.Elapsed.includes('.'), `${elapsedMs}ms rendered with a decimal (raw seconds): ${timing.Elapsed}`);
+    assert.equal(timingCells(output, '00001-alpha').elapsed, expected, 'the item and queue share the same human duration formatter');
+  }
+});
+
+test('00163 AC4 adversarial: a clock-skewed now renders the exact "0s" fallback at the queue header and the item', () => {
+  const startedMs = Date.parse('2026-12-15T08:46:00.000Z');
+  const stamp = new Date(startedMs).toISOString();
+  const manifest = {
+    batchId: 'batch-ac4-skew', status: 'in_progress', total: 1, currentIndex: 0,
+    startedAt: stamp, endedAt: null,
+    queue: [timingItem(0, '00001-alpha', 'in_progress', { startedAt: stamp, endedAt: null })]
+  };
+  const output = queue.formatStatus(manifest, { now: startedMs - 5 * 60_000 });
+  const timing = parseQueueTiming(queueTimingLine(output));
+  assert.equal(timing.Elapsed, '0s', 'negative queue elapsed clamps to the exact "0s" fallback');
+  assert.equal(timingCells(output, '00001-alpha').elapsed, '0s', 'negative item elapsed clamps to "0s" too');
+});
+
+// 00163 (issue #241) Task 3 (AC5): a manifest with no timing fields renders item
+// elapsed from the recorded durationMs with "-" start/end stamps and needs no
+// migration. The legacy fallback already landed with the shared renderer in an
+// earlier task, so these are strict pins of the assigned criterion, not TDD-red.
+// AC1-AC4 and AC6-AC7 are owned by other tasks and are not claimed here.
+
+test('00163 AC5: legacy items with only durationMs render "-" stamps and humanized elapsed', () => {
+  const manifest = {
+    batchId: 'batch-ac5-legacy', status: 'completed', total: 3, currentIndex: 2,
+    createdAt: '2026-12-15T08:46:00.000Z',
+    queue: [
+      timingItem(0, '00001-alpha', 'completed', { durationMs: 42_000 }),
+      timingItem(1, '00002-beta', 'failed', { durationMs: 12 * 60_000 + 20_000, error: 'boom' }),
+      timingItem(2, '00003-gamma', 'awaiting_implementation', { durationMs: 2_893_497 })
+    ]
+  };
+  const output = queue.formatStatus(manifest, { now: Date.parse('2026-12-15T09:00:00.000Z') });
+  assert.deepEqual(timingCells(output, '00001-alpha'),
+    { start: '-', end: '-', elapsed: '42s' }, 'a completed legacy item falls back to its durationMs with "-" stamps');
+  assert.deepEqual(timingCells(output, '00002-beta'),
+    { start: '-', end: '-', elapsed: '12m20s' }, 'a failed legacy item falls back to its own durationMs');
+  assert.deepEqual(timingCells(output, '00003-gamma'),
+    { start: '-', end: '-', elapsed: '48m13s' }, 'a still-unresolved legacy item shows "-" end, not a fabricated running stamp');
+});
+
+test('00163 AC5 adversarial: a legacy item without a durationMs pins the exact "-" elapsed fallback', () => {
+  const manifest = {
+    batchId: 'batch-ac5-noduration', status: 'paused', total: 3, currentIndex: 0,
+    createdAt: '2026-12-15T08:46:00.000Z',
+    queue: [
+      timingItem(0, '00001-alpha', 'awaiting_implementation'),
+      timingItem(1, '00002-beta', 'in_progress', { durationMs: null }),
+      timingItem(2, '00003-gamma', 'pending', { durationMs: undefined })
+    ]
+  };
+  const output = queue.formatStatus(manifest, { now: Date.parse('2026-12-15T09:00:00.000Z') });
+  for (const slug of ['00001-alpha', '00002-beta', '00003-gamma']) {
+    assert.deepEqual(timingCells(output, slug),
+      { start: '-', end: '-', elapsed: '-' }, `${slug} pins exact "-" fallbacks in all three timing cells`);
+  }
+});
+
+test('00163 AC5 adversarial: repeated renders of a legacy manifest never migrate it and never grow elapsed', () => {
+  const manifest = {
+    batchId: 'batch-ac5-readonly', status: 'paused', total: 2, currentIndex: 0,
+    createdAt: '2026-12-15T08:46:00.000Z',
+    queue: [
+      timingItem(0, '00001-alpha', 'in_progress', { durationMs: 913 }),
+      timingItem(1, '00002-beta', 'pending', { durationMs: null })
+    ]
+  };
+  const before = JSON.parse(JSON.stringify(manifest));
+  const first = queue.formatStatus(manifest, { now: Date.parse('2026-12-15T08:46:00.000Z') });
+  const later = queue.formatStatus(manifest, { now: Date.parse('2026-12-15T18:00:00.000Z') });
+  assert.deepEqual(manifest, before, 'rendering a legacy manifest adds no timing fields (no migration)');
+  const earlyItem = timingCells(first, '00001-alpha');
+  const laterItem = timingCells(later, '00001-alpha');
+  assert.deepEqual(earlyItem, laterItem,
+    'legacy item elapsed is fixed from durationMs, so a later now cannot grow it');
+  assert.deepEqual(earlyItem,
+    { start: '-', end: '-', elapsed: '0s' }, 'durationMs 913 pins the exact "0s" fallback, not a live elapsed');
+});
+
+test('00163 AC5 adversarial: the durationMs fallback is per item and leaves stamped items untouched', () => {
+  const startedAt = '2026-12-15T08:46:00.000Z';
+  const manifest = {
+    batchId: 'batch-ac5-mixed', status: 'in_progress', total: 3, currentIndex: 1,
+    startedAt, endedAt: null,
+    queue: [
+      timingItem(0, '00001-alpha', 'completed', {
+        startedAt, endedAt: '2026-12-15T08:58:20.000Z', durationMs: 999
+      }),
+      timingItem(1, '00002-beta', 'awaiting_implementation', { durationMs: 5 * 60_000 + 5_000 }),
+      timingItem(2, '00003-gamma', 'pending', { startedAt: null, endedAt: null, durationMs: null })
+    ]
+  };
+  const output = queue.formatStatus(manifest, { now: Date.parse(startedAt) + 42_000 });
+  assert.deepEqual(timingCells(output, '00001-alpha'),
+    { start: '2026-12-15 08:46Z', end: '2026-12-15 08:58Z', elapsed: '12m20s' },
+    'a stamped item keeps its start-to-end total and does not fall back to durationMs');
+  assert.deepEqual(timingCells(output, '00002-beta'),
+    { start: '-', end: '-', elapsed: '5m05s' }, 'a legacy neighbour falls back to durationMs');
+  assert.deepEqual(timingCells(output, '00003-gamma'),
+    { start: '-', end: '-', elapsed: '-' }, 'a legacy pending item pins the exact "-" fallbacks');
+});
+
+test('00163 AC5 adversarial: a retried legacy failure and a late legacy failure keep durationMs elapsed with "-" stamps', () => {
+  const attempts = [
+    ['00001-alpha', 'in_progress', { durationMs: 2 * 60_000 + 3_000, error: 'first failure' }],
+    ['00002-beta', 'failed', { durationMs: 3 * 60_000 + 7_000, error: 'second, distinct failure' }],
+    ['00003-gamma', 'completed', { durationMs: 4 * 60_000 + 11_000, error: 'failure recorded after completion' }]
+  ];
+  const manifest = {
+    batchId: 'batch-ac5-retry', status: 'in_progress', total: attempts.length, currentIndex: 0,
+    createdAt: '2026-12-15T08:46:00.000Z',
+    queue: attempts.map(([slug, status, extra], index) => timingItem(index, slug, status, extra))
+  };
+  const output = queue.formatStatus(manifest, { now: Date.parse('2026-12-15T18:00:00.000Z') });
+  assert.deepEqual(timingCells(output, '00001-alpha'),
+    { start: '-', end: '-', elapsed: '2m03s' }, 'a re-delegated legacy failure shows no fabricated start or running end');
+  assert.deepEqual(timingCells(output, '00002-beta'),
+    { start: '-', end: '-', elapsed: '3m07s' }, 'a distinct legacy failure still falls back to its own durationMs');
+  assert.deepEqual(timingCells(output, '00003-gamma'),
+    { start: '-', end: '-', elapsed: '4m11s' }, 'a late failure after completion keeps the recorded durationMs with no invented stamp');
+});
+
+test('00163 AC5 consumer: sdw-batch status prints the legacy durationMs fallback without migrating the manifest (producer: createManifest, consumer: status case)', () => {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-163-ac5-cli-'));
+  try {
+    const specs = [writeSpec(root, '00001-alpha.md', '00001-alpha')];
+    const config = queue.loadConfig(root);
+    const manifest = queue.createManifest({ specs, options: { batchId: 'batch-163-ac5' }, config });
+    // Model a record written before the timing fields existed: strip every
+    // startedAt/endedAt and keep only the recorded durationMs.
+    delete manifest.startedAt;
+    delete manifest.endedAt;
+    for (const item of manifest.queue) {
+      delete item.startedAt;
+      delete item.endedAt;
+      item.durationMs = 2 * 60_000 + 3_000;
+    }
+    manifest.status = 'in_progress';
+    manifest.queue[0].status = 'awaiting_implementation';
+    queue.saveManifest(config, manifest);
+    const manifestFile = path.join(root, '.sdw', 'state', `${manifest.batchId}.json`);
+    const onDiskBefore = fs.readFileSync(manifestFile, 'utf8');
+
+    const { code, out } = captureStatus(['status', '--root', root, '--batch-id', manifest.batchId]);
+    assert.equal(code, 0, `expected status to exit 0, got ${code}: ${out}`);
+    assert.deepEqual(timingCells(out, '00001-alpha'),
+      { start: '-', end: '-', elapsed: '2m03s' }, 'the CLI renders the legacy fallback with "-" stamps');
+    assert.equal(fs.readFileSync(manifestFile, 'utf8'), onDiskBefore,
+      'status does not migrate the legacy manifest on disk');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+// 00163 (issue #241) Task 4 (AC6): first delegation stamps the item start once,
+// the stamp survives pause and resume, and status rendering is read-only.
+// TDD-red by design for the stamping half: executeQueue still records only
+// durationMs and never writes item.startedAt / item.endedAt on delegation or
+// retry, so the stamp and clear assertions below fail until step 1 lands. The
+// rendering-purity test pins an already-pure surface and is expected green.
+// AC1-AC5 and AC7 are owned by other tasks and are not asserted here.
+
+test('00163 AC6: first delegation stamps startedAt once and resume preserves the original stamp', () => {
+  const { root, specs } = setup();
+  try {
+    // A paused run makes the batch pause immediately after delegating item 0.
+    const invoke = ({ runId }) => {
+      writeState(root, runId, 'paused');
+      return 4;
+    };
+    const before = Date.now();
+    assert.equal(queue.runBatch(specs, { root, noSync: true, _invoke: invoke }), 4,
+      'a paused run pauses the batch after the first delegation');
+    const after = Date.now();
+
+    const config = queue.loadConfig(root);
+    let manifest = queue.loadManifest(config);
+    assert.equal(manifest.status, 'paused');
+    const firstStamp = manifest.queue[0].startedAt;
+    assert.ok(firstStamp && Number.isFinite(Date.parse(firstStamp)),
+      'the first delegation persists an ISO startedAt on the item');
+    const stampMs = Date.parse(firstStamp);
+    assert.ok(stampMs >= before - 2000 && stampMs <= after + 2000,
+      'the start stamp is taken at delegation time, not reused from manifest creation');
+    assert.equal(manifest.queue[0].endedAt, null, 'a paused, unresolved item has no end stamp');
+
+    // Simulate hours passing, then resume while the run is still paused. The
+    // item is delegated again; its original start must survive untouched.
+    assert.equal(queue.resumeBatch(manifest.batchId, { root, noSync: true, _invoke: invoke }), 4,
+      'resume re-delegates the still-paused item and pauses again');
+
+    manifest = queue.loadManifest(config, manifest.batchId);
+    assert.equal(manifest.queue[0].startedAt, firstStamp,
+      'resume preserves the original start stamp and does not restamp the item');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00163 AC6 adversarial: a failed item re-delegated on resume keeps its start and clears its end', () => {
+  const { root, specs } = setup();
+  try {
+    const config = queue.loadConfig(root);
+    const manifest = queue.createManifest({ specs, options: { batchId: 'batch-ac6-retry' }, config });
+    const startedAt = new Date(Date.now() - 60_000).toISOString();
+    const endedAt = new Date(Date.now() - 30_000).toISOString();
+    manifest.status = 'paused';
+    manifest.currentIndex = 0;
+    Object.assign(manifest.queue[0], {
+      status: 'failed', runId: 'run-ac6-failed', error: 'first failure', startedAt, endedAt
+    });
+    queue.saveManifest(config, manifest);
+
+    const invoke = ({ runId }) => {
+      writeState(root, runId, 'paused');
+      return 4;
+    };
+    assert.equal(queue.resumeBatch(manifest.batchId, { root, noSync: true, _invoke: invoke }), 4,
+      'resume re-delegates the failed item and pauses again');
+
+    const retried = queue.loadManifest(config, manifest.batchId);
+    assert.equal(retried.queue[0].startedAt, startedAt,
+      'the retried item keeps its original start across the new delegation');
+    assert.equal(retried.queue[0].endedAt, null,
+      're-delegation clears the prior end so a retry shows running, not a stale end');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00163 AC6 adversarial: a legacy item with no start stamp is stamped on its first delegation after resume', () => {
+  const { root, specs } = setup();
+  try {
+    const config = queue.loadConfig(root);
+    const manifest = queue.createManifest({ specs, options: { batchId: 'batch-ac6-legacy' }, config });
+    // A record written before the timing fields existed: no stamps anywhere,
+    // an unresolved item with only durationMs and a runId of a paused run.
+    delete manifest.startedAt;
+    delete manifest.endedAt;
+    for (const item of manifest.queue) {
+      delete item.startedAt;
+      delete item.endedAt;
+      item.durationMs = 2 * 60_000 + 3_000;
+    }
+    manifest.status = 'paused';
+    manifest.queue[0].status = 'awaiting_implementation';
+    manifest.queue[0].runId = 'run-ac6-legacy';
+    writeState(root, 'run-ac6-legacy', 'paused');
+    queue.saveManifest(config, manifest);
+
+    const before = Date.now();
+    const invoke = ({ runId }) => {
+      writeState(root, runId, 'paused');
+      return 4;
+    };
+    assert.equal(queue.resumeBatch(manifest.batchId, { root, noSync: true, _invoke: invoke }), 4,
+      'resume re-delegates the legacy item and pauses again');
+    const after = Date.now();
+
+    const updated = queue.loadManifest(config, manifest.batchId);
+    const stamp = updated.queue[0].startedAt;
+    assert.ok(stamp && Number.isFinite(Date.parse(stamp)),
+      'the first delegation after upgrade stamps the legacy item start');
+    assert.ok(Date.parse(stamp) >= before - 2000 && Date.parse(stamp) <= after + 2000,
+      'the legacy start is stamped at delegation, not reconstructed from run state');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00163 AC6: a paused batch for hours keeps a growing item elapsed while status rendering never writes the manifest', () => {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-163-ac6-purity-'));
+  try {
+    const specs = [writeSpec(root, '00001-alpha.md', '00001-alpha')];
+    const config = queue.loadConfig(root);
+    const manifest = queue.createManifest({ specs, options: { batchId: 'batch-ac6-purity' }, config });
+    const startedMs = Date.parse('2026-12-15T08:46:00.000Z');
+    manifest.status = 'paused';
+    manifest.startedAt = new Date(startedMs).toISOString();
+    manifest.endedAt = null;
+    manifest.queue[0].status = 'awaiting_implementation';
+    manifest.queue[0].startedAt = new Date(startedMs).toISOString();
+    manifest.queue[0].endedAt = null;
+    queue.saveManifest(config, manifest);
+
+    const before = JSON.parse(JSON.stringify(manifest));
+    const manifestFile = queue.manifestFilePath(config, manifest.batchId);
+    const onDiskBefore = fs.readFileSync(manifestFile, 'utf8');
+
+    const first = queue.formatStatus(manifest, { now: startedMs + 7 * 60 * 60_000 + 58 * 60_000 });
+    const later = queue.formatStatus(manifest, { now: startedMs + 8 * 60 * 60_000 + 5 * 60_000 });
+    assert.deepEqual(timingCells(first, '00001-alpha'),
+      { start: '2026-12-15 08:46Z', end: 'running', elapsed: '7h58m' });
+    assert.equal(timingCells(later, '00001-alpha').elapsed, '8h05m',
+      'a paused unresolved item keeps growing wall-clock elapsed across renders');
+    assert.deepEqual(manifest, before, 'formatStatus does not mutate the in-memory manifest');
+    assert.equal(fs.readFileSync(manifestFile, 'utf8'), onDiskBefore,
+      'formatStatus does not write the manifest on disk');
+
+    // Named consumer: `sdw-batch status` renders through the same formatStatus.
+    const { code, out } = captureStatus(['status', '--root', root, '--batch-id', manifest.batchId]);
+    assert.equal(code, 0, `expected status to exit 0, got ${code}: ${out}`);
+    assert.equal(timingCells(out, '00001-alpha').end, 'running', 'the CLI shows the unresolved item as running');
+    assert.equal(fs.readFileSync(manifestFile, 'utf8'), onDiskBefore,
+      'status rendering never writes the manifest through the CLI consumer either');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+// 00163 (issue #241) Task 5 (AC7): `sdw-batch status --json` prints the raw
+// manifest unchanged, including the new queue- and item-level timestamp fields.
+// The machine path prints JSON.stringify(manifest) directly, so it must surface
+// persisted stamps verbatim and never leak the human timing table. AC1-AC6 are
+// owned by other tasks and are deliberately not claimed here.
+
+function jsonStatus(root, batchId) {
+  const argv = ['status', '--root', root];
+  if (batchId) argv.push('--batch-id', batchId);
+  argv.push('--json');
+  return captureStatus(argv);
+}
+
+test('00163 AC7: status --json prints the raw manifest byte-for-byte including queue and item timestamp fields', () => {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-163-ac7-'));
+  try {
+    const specs = [writeSpec(root, '00001-alpha.md', '00001-alpha'), writeSpec(root, '00002-beta.md', '00002-beta')];
+    const config = queue.loadConfig(root);
+    const manifest = queue.createManifest({ specs, options: { batchId: 'batch-ac7-json' }, config });
+    const queueStarted = '2026-12-15T08:46:37.187Z';
+    const queueEnded = '2026-12-15T16:44:12.500Z';
+    Object.assign(manifest, { status: 'completed_with_errors', startedAt: queueStarted, endedAt: queueEnded });
+    Object.assign(manifest.queue[0], {
+      status: 'completed', startedAt: '2026-12-15T08:46:40.000Z', endedAt: '2026-12-15T08:58:20.000Z'
+    });
+    Object.assign(manifest.queue[1], {
+      status: 'failed', startedAt: '2026-12-15T09:00:00.000Z', endedAt: '2026-12-15T10:05:00.000Z', error: 'boom'
+    });
+    queue.saveManifest(config, manifest);
+
+    const raw = fs.readFileSync(queue.manifestFilePath(config, manifest.batchId), 'utf8');
+    const { code, out, err } = jsonStatus(root, manifest.batchId);
+    assert.equal(code, 0, `expected status --json to exit 0, got ${code}: ${out}\n${err}`);
+    assert.equal(`${out.trim()}\n`, raw, 'stdout must be byte-identical to the raw manifest file');
+    assert.deepEqual(JSON.parse(out), JSON.parse(raw));
+
+    const printed = JSON.parse(out);
+    assert.equal(printed.startedAt, queueStarted, 'the new queue startedAt field prints unchanged');
+    assert.equal(printed.endedAt, queueEnded, 'the new queue endedAt field prints unchanged');
+    assert.equal(printed.queue[0].startedAt, '2026-12-15T08:46:40.000Z', 'the first item startedAt prints unchanged');
+    assert.equal(printed.queue[0].endedAt, '2026-12-15T08:58:20.000Z', 'the first item endedAt prints unchanged');
+    assert.equal(printed.queue[1].startedAt, '2026-12-15T09:00:00.000Z', 'the failed item startedAt prints unchanged');
+    assert.equal(printed.queue[1].endedAt, '2026-12-15T10:05:00.000Z', 'the failed item endedAt prints unchanged');
+
+    // Machine path: no human timing table or header leaks into stdout/stderr.
+    for (const text of [out, err]) {
+      assert.ok(!/^Status:/m.test(text), `no human Status header in --json output: ${text}`);
+      assert.ok(!/^Started:/m.test(text), `no human Started timing line in --json output: ${text}`);
+      assert.ok(!text.includes('-+-'), 'no ASCII table rule in --json output');
+    }
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00163 AC7 adversarial: repeated --json status calls stay byte-identical and write nothing', () => {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-163-ac7-readonly-'));
+  try {
+    const specs = [writeSpec(root, '00001-alpha.md', '00001-alpha')];
+    const config = queue.loadConfig(root);
+    const manifest = queue.createManifest({ specs, options: { batchId: 'batch-ac7-readonly' }, config });
+    Object.assign(manifest, { status: 'paused' });
+    Object.assign(manifest.queue[0], {
+      status: 'awaiting_implementation', startedAt: '2026-12-15T08:46:40.000Z', endedAt: null
+    });
+    queue.saveManifest(config, manifest);
+    const file = queue.manifestFilePath(config, manifest.batchId);
+    const before = fs.readFileSync(file, 'utf8');
+    const beforeMtime = fs.statSync(file).mtimeMs;
+
+    const first = jsonStatus(root, manifest.batchId);
+    const second = jsonStatus(root, manifest.batchId);
+    const third = jsonStatus(root, manifest.batchId);
+    assert.equal(first.code, 0);
+    assert.equal(second.code, 0);
+    assert.equal(third.code, 0);
+    assert.equal(second.out, first.out, 'a repeated read emits identical JSON');
+    assert.equal(third.out, first.out, 'a third read emits identical JSON');
+    assert.equal(JSON.parse(first.out).queue[0].startedAt, '2026-12-15T08:46:40.000Z');
+    assert.equal(fs.readFileSync(file, 'utf8'), before, 'the raw manifest is unchanged on disk');
+    assert.equal(fs.statSync(file).mtimeMs, beforeMtime, 'status --json does not write or touch the manifest');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00163 AC7 adversarial: a legacy manifest without timing fields prints raw unchanged with no fabricated stamps', () => {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-163-ac7-legacy-'));
+  try {
+    const specs = [writeSpec(root, '00001-alpha.md', '00001-alpha')];
+    const config = queue.loadConfig(root);
+    const manifest = queue.createManifest({ specs, options: { batchId: 'batch-ac7-legacy' }, config });
+    delete manifest.startedAt;
+    delete manifest.endedAt;
+    for (const item of manifest.queue) {
+      delete item.startedAt;
+      delete item.endedAt;
+      item.durationMs = 2 * 60_000 + 3_000;
+    }
+    manifest.status = 'in_progress';
+    manifest.queue[0].status = 'awaiting_implementation';
+    queue.saveManifest(config, manifest);
+    const raw = fs.readFileSync(queue.manifestFilePath(config, manifest.batchId), 'utf8');
+
+    const { code, out } = jsonStatus(root, manifest.batchId);
+    assert.equal(code, 0);
+    assert.equal(`${out.trim()}\n`, raw, 'the legacy raw manifest prints byte-identically');
+    const printed = JSON.parse(out);
+    assert.equal(printed.startedAt, undefined, 'no fabricated queue startedAt');
+    assert.equal(printed.endedAt, undefined, 'no fabricated queue endedAt');
+    assert.equal(printed.queue[0].startedAt, undefined, 'no fabricated item startedAt');
+    assert.equal(printed.queue[0].endedAt, undefined, 'no fabricated item endedAt');
+    assert.equal(printed.queue[0].durationMs, 2 * 60_000 + 3_000, 'the recorded durationMs is preserved unchanged');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00163 AC7 adversarial: a failure recorded after completion keeps its exact timestamps and error in the raw --json output', () => {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-163-ac7-late-failure-'));
+  try {
+    const specs = [writeSpec(root, '00001-alpha.md', '00001-alpha')];
+    const config = queue.loadConfig(root);
+    const manifest = queue.createManifest({ specs, options: { batchId: 'batch-ac7-late' }, config });
+    Object.assign(manifest, { status: 'halted' });
+    Object.assign(manifest.queue[0], {
+      status: 'failed',
+      startedAt: '2026-12-15T08:46:00.000Z',
+      endedAt: '2026-12-15T08:58:20.000Z',
+      error: 'failure recorded after completion'
+    });
+    queue.saveManifest(config, manifest);
+    const raw = fs.readFileSync(queue.manifestFilePath(config, manifest.batchId), 'utf8');
+
+    const { code, out } = jsonStatus(root, manifest.batchId);
+    assert.equal(code, 0);
+    assert.equal(`${out.trim()}\n`, raw, 'the raw manifest with the late failure prints byte-identically');
+    const printed = JSON.parse(out);
+    assert.equal(printed.queue[0].startedAt, '2026-12-15T08:46:00.000Z');
+    assert.equal(printed.queue[0].endedAt, '2026-12-15T08:58:20.000Z');
+    assert.equal(printed.queue[0].error, 'failure recorded after completion', 'the late failure text is preserved verbatim');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00163 AC7 consumer: a stamp written by executeQueue delegation surfaces verbatim through status --json (producer: batch_queue.cjs)', () => {
+  const { root, specs } = setup();
+  try {
+    const invoke = ({ runId }) => { writeState(root, runId, 'paused'); return 4; };
+    assert.equal(queue.runBatch(specs, { root, noSync: true, _invoke: invoke }), 4);
+    const config = queue.loadConfig(root);
+    const manifest = queue.loadManifest(config);
+    const stamped = manifest.queue[0].startedAt;
+    assert.ok(stamped && Number.isFinite(Date.parse(stamped)), 'the producer stamped the item start on delegation');
+
+    const { code, out } = jsonStatus(root, manifest.batchId);
+    assert.equal(code, 0);
+    assert.equal(
+      `${out.trim()}\n`,
+      fs.readFileSync(queue.manifestFilePath(config, manifest.batchId), 'utf8'),
+      'the printed document equals the on-disk manifest'
+    );
+    assert.equal(JSON.parse(out).queue[0].startedAt, stamped, 'the producer stamp reaches the --json consumer unchanged');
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
