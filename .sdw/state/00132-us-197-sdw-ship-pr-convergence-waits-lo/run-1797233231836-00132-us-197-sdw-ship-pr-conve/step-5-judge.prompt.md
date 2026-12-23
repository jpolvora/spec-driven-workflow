# Conformance judge — 00132-us-197-sdw-ship-pr-convergence-waits-lo

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (3)
- AC1: When sdw-ship-pr waits in a native check watch or poll sleep beyond one poll interval, the system shall log periodic progress lines with elapsed time and the current check summary.
- AC2: When the pre-PR test gate starts, the system shall log that the gate is running before execution, so long gate waits are distinguishable from hangs.
- AC3: The system shall preserve all existing settle bounds (maximum rounds, confirmation settle, merge settle timeout) while adding progress logging.

## Code diff (2 file(s), 21045 byte(s))

### Touched files
- skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
- tests/sdw_ship_pr_wait_progress.test.cjs

```diff
diff --git a/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs b/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
index 738477e..de77fc5 100644
--- a/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
+++ b/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
@@ -1364,7 +1364,7 @@ async function runShipPr(options = {}, customExecutor = null) {
       boardRow('tests', 'skipped', 'dry-run: tests were not executed');
     } else {
       const testCmd = (config.verification && config.verification.testCommand) || 'npm test';
-      log(`[sdw-ship-pr] Running runAllTests (${testCmd})...`);
+      log(`[sdw-ship-pr] Running runAllTests test gate (${testCmd}); expected duration up to ${verificationTimeoutMs}ms (timeout budget).`);
       try {
         executor(testCmd, { timeout: verificationTimeoutMs });
         boardRow('tests', 'pass', `${testCmd} exited 0`);
@@ -1692,6 +1692,11 @@ async function runShipPr(options = {}, customExecutor = null) {
           : Math.max(0, Number(options.pollIntervalMs) || 0);
         // Native SCM wait first: a provider that supports watch blocks until the
         // checks settle, so no shell timer is needed. Otherwise interval polling.
+        // Spec 00132: announce the watch budget before the support probe (itself
+        // a `gh run watch` call) and before any blocking watch.
+        if (pollIntervalMs > 0 && !dryRun && options.nativeWatch !== false && prResult.number) {
+          log(`[sdw-ship-pr] Native check watch budget: if supported, watching until checks settle (refresh every ${Math.max(1, Math.ceil(pollIntervalMs / 1000) || 10)}s); otherwise the bounded poll interval (${pollIntervalMs}ms) applies.`);
+        }
         const nativeWatch = pollIntervalMs > 0
           && !dryRun
           && options.nativeWatch !== false
@@ -1710,6 +1715,36 @@ async function runShipPr(options = {}, customExecutor = null) {
           if (previous && (previous.detected || !record.detected)) return;
           report.reviewConvergence.checksStart = record;
         };
+        // Spec 00132: bounded waits must emit progress lines so a healthy
+        // wait is distinguishable from a hang. The summary reuses the last
+        // snapshot observed by awaitChecksToStart (no extra provider poll,
+        // which scripted check sequences count in order).
+        let lastChecksSnapshot = [];
+        const summarizeChecks = (checks) => {
+          if (!Array.isArray(checks) || checks.length === 0) return 'no checks reported yet';
+          let passed = 0;
+          let failed = 0;
+          let pending = 0;
+          for (const check of checks) {
+            const state = String((check && (check.state || check.bucket)) || '').toLowerCase();
+            if (/pass|success|succeed|approved|neutral|skip/.test(state)) passed += 1;
+            else if (/fail|error|broken|timed_out|action_required|rejected/.test(state)) failed += 1;
+            else pending += 1;
+          }
+          return `${checks.length} checks (pass: ${passed}, pending: ${pending}, fail: ${failed})`;
+        };
+        const sleepWithProgress = async (sleepMs, startedAt = Date.now()) => {
+          if (!(sleepMs > 0)) return;
+          const cadenceMs = Math.max(pollIntervalMs, 1000);
+          let remainingMs = sleepMs;
+          while (remainingMs > 0) {
+            const chunkMs = Math.min(remainingMs, cadenceMs);
+            await new Promise(r => setTimeout(r, chunkMs));
+            remainingMs -= chunkMs;
+            const elapsedMs = Date.now() - startedAt;
+            log(`[sdw-ship-pr] Waiting for checks: elapsed ${elapsedMs}ms; ${summarizeChecks(lastChecksSnapshot)} (poll interval ${pollIntervalMs}ms).`);
+          }
+        };
         const awaitChecksToStart = async () => {
           if (dryRun || pollIntervalMs <= 0 || checksStartTimeoutMs <= 0 || !prResult.number) return;
           const startedAt = Date.now();
@@ -1719,6 +1754,7 @@ async function runShipPr(options = {}, customExecutor = null) {
             let observed = 0;
             try {
               const snapshot = await provider.checkPrStatus(prResult.number);
+              if (snapshot && Array.isArray(snapshot.checks)) lastChecksSnapshot = snapshot.checks;
               observed = snapshot && Array.isArray(snapshot.checks) ? snapshot.checks.length : 0;
             } catch (e) {
               observed = 0;
@@ -1744,7 +1780,7 @@ async function runShipPr(options = {}, customExecutor = null) {
           if (nativeWatch && prResult.number) {
             try {
               const seconds = Math.max(1, Math.ceil(pollIntervalMs / 1000) || 10);
-              log(`[sdw-ship-pr] Waiting with native check watch (${scmProviderName} PR #${prResult.number}).`);
+              log(`[sdw-ship-pr] Waiting with native check watch (${scmProviderName} PR #${prResult.number}). Expected wait budget: watching until checks settle, refreshed every ${seconds}s.`);
               const watchedRaw = await provider.watchPrChecks(prResult.number, { intervalSeconds: seconds });
               let watched = [];
               try { watched = JSON.parse(String(watchedRaw || '[]')); } catch (e) { watched = []; }
@@ -1759,7 +1795,7 @@ async function runShipPr(options = {}, customExecutor = null) {
               warn(`[sdw-ship-pr] Native check watch ended (${watchErr.message}); falling back to the poll interval.`);
             }
           }
-          if (pollIntervalMs > 0) await new Promise(r => setTimeout(r, pollIntervalMs));
+          if (pollIntervalMs > 0) await sleepWithProgress(pollIntervalMs);
         };
         // Confirmation settle (spec 00099, CR-001): a native watch returns
         // immediately for already-finished runs, so waitForNextRound alone
@@ -1773,7 +1809,7 @@ async function runShipPr(options = {}, customExecutor = null) {
           await waitForNextRound();
           const elapsedMs = Date.now() - startedAt;
           if (elapsedMs < settleMs) {
-            await new Promise(r => setTimeout(r, settleMs - elapsedMs));
+            await sleepWithProgress(settleMs - elapsedMs, startedAt);
           }
         };
         const confirmConverged = async () => {
diff --git a/tests/sdw_ship_pr_wait_progress.test.cjs b/tests/sdw_ship_pr_wait_progress.test.cjs
new file mode 100644
index 0000000..3205909
--- /dev/null
+++ b/tests/sdw_ship_pr_wait_progress.test.cjs
@@ -0,0 +1,334 @@
+'use strict';
+
+// Spec 00132 / issue #197 (Retro RETRO-006): sdw-ship-pr's convergence waits
+// logged entry into the native check watch and the fallback warning, then
+// waited silently. Poll-interval sleeps (20 s default), the confirmation
+// settle (>= 20 s), native watches (minutes), and the preceding local `npm
+// test` gate (~2 min) produced no elapsed/progress lines, so a healthy
+// bounded wait looked like a hang and was interrupted mid-settle.
+//
+// Contract asserted here:
+// - AC1: a poll sleep longer than one poll interval emits periodic progress
+//   lines with elapsed time and the current check summary; no wait means no
+//   progress lines; the native watch path announces its bounded-wait budget
+//   before the watch blocks.
+// - AC2: the pre-PR test gate announces that the gate is running, with an
+//   expected duration, before the test command is executed.
+// - AC3: adding progress logging preserves the existing settle bounds:
+//   maximum rounds, the non-zero confirmation settle, and the merge settle
+//   timeout.
+
+const test = require('node:test');
+const assert = require('node:assert');
+const fs = require('fs');
+const path = require('path');
+const os = require('os');
+
+const sdwShipPr = require('../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');
+
+const PENDING_CHECK = { name: 'test', state: 'pending', bucket: 'pending', link: 'https://github.com/fake-owner/fake-repo/actions/runs/222/job/2' };
+const PASS_CHECK = { name: 'test', state: 'pass', bucket: 'pass', link: 'https://github.com/fake-owner/fake-repo/actions/runs/222/job/2' };
+
+function setupTestWorkspace(overrides = {}) {
+  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-ship-wait-progress-'));
+  const sdwDir = path.join(tmpDir, '.sdw');
+  fs.mkdirSync(path.join(sdwDir, 'state'), { recursive: true });
+  const config = {
+    scmProvider: 'github',
+    baseBranch: 'master',
+    pushDelivery: false,
+    scmCodeReviewEnabled: true,
+    requiredBuild: false,
+    runAllTests: false,
+    securityChecksEnabled: false,
+    ...overrides
+  };
+  fs.writeFileSync(path.join(sdwDir, 'config.json'), JSON.stringify(config, null, 2), 'utf8');
+  return { tmpDir, config };
+}
+
+// Captures console.log lines and every executor call into one ordered event
+// list so a test can assert that a log line was emitted before a command ran.
+function startCapture() {
+  const events = [];
+  const originalLog = console.log;
+  const originalWarn = console.warn;
+  console.log = (...args) => { events.push({ type: 'log', line: args.join(' ') }); };
+  console.warn = (...args) => { events.push({ type: 'warn', line: args.join(' ') }); };
+  return {
+    events,
+    logLines: () => events.filter(e => e.type === 'log' || e.type === 'warn').map(e => e.line),
+    restore: () => { console.log = originalLog; console.warn = originalWarn; }
+  };
+}
+
+// Fake SCM executor: `gh pr checks` snapshots follow `script` in call order
+// (clamped at the last entry); native watch is exercised only when asked.
+function fakeChecksExecutor(script, events, options = {}) {
+  let checksCalls = 0;
+  return (cmd) => {
+    events.push({ type: 'call', cmd });
+    if (cmd.includes('gh run watch --help')) {
+      return options.nativeWatch
+        ? 'FLAGS\n      --exit-status   Exit with non-zero status if run fails\n      --interval      Refresh interval'
+        : '';
+    }
+    if (cmd.includes('gh run watch')) return '';
+    if (cmd.includes('pr checks --help')) return '';
+    if (cmd.includes('pr checks')) return JSON.stringify(script[Math.min(checksCalls++, script.length - 1)]);
+    if (cmd.includes('reviewThreads')) {
+      return JSON.stringify({ data: { repository: { pullRequest: { reviewThreads: { nodes: [] } } } } });
+    }
+    if (cmd.includes('gh repo view')) return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
+    if (cmd.includes('gh pr list')) return JSON.stringify([{ number: 42, url: 'https://github.com/fake-owner/fake-repo/pull/42', headRefName: 'develop', baseRefName: 'master' }]);
+    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
+    if (cmd.includes('gh auth status')) return 'Logged in';
+    return '';
+  };
+}
+
+// A convergence heartbeat: a ship-pr line carrying elapsed time and some
+// current check summary (state names or a check count). Round-boundary lines
+// ("Convergence round N/M") do not qualify; the line must describe a wait.
+const ELAPSED_RE = /(elapsed|waited|waiting\s+for|after)\b[^\n]*\b\d+(\.\d+)?\s*(ms|s|sec|secs|second|seconds|m|min|mins|minute|minutes)\b/i;
+const SUMMARY_RE = /(\b\d+\s+checks?\b|\bchecks?\b|\bpending\b|\bpass\w*\b|\bfail\w*\b)/i;
+
+function isProgressLine(line) {
+  if (!/\[sdw-ship-pr\]/i.test(line)) return false;
+  if (/Convergence round \d+\/\d+/i.test(line)) return false;
+  return ELAPSED_RE.test(line) && SUMMARY_RE.test(line);
+}
+
+test('00132 AC1: a poll sleep beyond the poll interval emits progress lines with elapsed time and the check summary', { timeout: 30000 }, async () => {
+  const { tmpDir, config } = setupTestWorkspace();
+  const capture = startCapture();
+  const fakeExecutor = fakeChecksExecutor([[PENDING_CHECK]], capture.events);
+  try {
+    await sdwShipPr.runShipPr({
+      projectRoot: tmpDir,
+      config,
+      head: 'develop',
+      base: 'master',
+      maxIterations: 2,
+      pollIntervalMs: 100,
+      checksStartTimeoutMs: 1000,
+      checksStartIntervalMs: 10
+    }, fakeExecutor);
+
+    // maxIterations: 2 with a still-pending check waits once (round 2 is the
+    // last round, so it does not settle again): one 100ms poll sleep.
+    const progress = capture.logLines().filter(isProgressLine);
+    assert.ok(progress.length >= 1, `The 100ms poll sleep beyond one poll interval must log a progress line (found ${progress.length})`);
+    for (const line of progress) {
+      assert.match(line, ELAPSED_RE, `The progress line reports elapsed time: ${line}`);
+      assert.match(line, SUMMARY_RE, `The progress line reports the current check summary: ${line}`);
+    }
+  } finally {
+    capture.restore();
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00132 AC1: progress lines follow the poll cadence instead of spamming round boundaries', { timeout: 30000 }, async () => {
+  const { tmpDir, config } = setupTestWorkspace();
+  const capture = startCapture();
+  const fakeExecutor = fakeChecksExecutor([[PENDING_CHECK]], capture.events);
+  try {
+    const startedAt = Date.now();
+    await sdwShipPr.runShipPr({
+      projectRoot: tmpDir,
+      config,
+      head: 'develop',
+      base: 'master',
+      maxIterations: 2,
+      pollIntervalMs: 100,
+      checksStartTimeoutMs: 1000,
+      checksStartIntervalMs: 10
+    }, fakeExecutor);
+    const elapsedMs = Date.now() - startedAt;
+
+    // One wait of one poll interval: at least one heartbeat, and no more than
+    // a few (a per-interval cadence, not a hot loop).
+    const progress = capture.logLines().filter(isProgressLine);
+    assert.ok(elapsedMs >= 90, `The poll-interval sleep must actually elapse (elapsed ${elapsedMs}ms)`);
+    assert.ok(progress.length >= 1, `The bounded wait emits at least one progress line (found ${progress.length})`);
+    assert.ok(progress.length <= 3, `Progress lines stay on the poll cadence rather than spamming (found ${progress.length})`);
+  } finally {
+    capture.restore();
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00132 AC1: no poll sleep means no convergence progress lines', { timeout: 30000 }, async () => {
+  const { tmpDir, config } = setupTestWorkspace();
+  const capture = startCapture();
+  const fakeExecutor = fakeChecksExecutor([[PENDING_CHECK]], capture.events);
+  try {
+    await sdwShipPr.runShipPr({
+      projectRoot: tmpDir,
+      config,
+      head: 'develop',
+      base: 'master',
+      maxIterations: 2,
+      pollIntervalMs: 0
+    }, fakeExecutor);
+
+    const progress = capture.logLines().filter(isProgressLine);
+    assert.strictEqual(progress.length, 0, 'Without a wait beyond one poll interval there is nothing to report as progress');
+  } finally {
+    capture.restore();
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00132 AC1: the native check watch announces its bounded-wait budget before the watch blocks', { timeout: 30000 }, async () => {
+  const { tmpDir, config } = setupTestWorkspace();
+  const capture = startCapture();
+  const fakeExecutor = fakeChecksExecutor([[PENDING_CHECK]], capture.events, { nativeWatch: true });
+  try {
+    await sdwShipPr.runShipPr({
+      projectRoot: tmpDir,
+      config,
+      head: 'develop',
+      base: 'master',
+      maxIterations: 1,
+      pollIntervalMs: 100,
+      checksStartTimeoutMs: 1000,
+      checksStartIntervalMs: 10
+    }, fakeExecutor);
+
+    const watchIndex = capture.events.findIndex(e => e.type === 'call' && e.cmd.includes('gh run watch'));
+    assert.ok(watchIndex > 0, 'The native check watch path is exercised');
+    const budgetLine = capture.events.slice(0, watchIndex).some(e =>
+      (e.type === 'log' || e.type === 'warn')
+      && /watch/i.test(e.line)
+      && /\b\d+(\.\d+)?\s*(ms|s|sec|secs|second|seconds|min|mins|minute|minutes)\b/i.test(e.line)
+    );
+    assert.ok(budgetLine, 'The native watch logs its expected wait budget before blocking, so a healthy watch is distinguishable from a hang');
+  } finally {
+    capture.restore();
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00132 AC2: the pre-PR test gate announces itself with an expected duration before the test command runs', { timeout: 30000 }, async () => {
+  const { tmpDir, config } = setupTestWorkspace({
+    runAllTests: true,
+    verification: { testCommand: 'npm test', timeoutMs: 1000 }
+  });
+  const capture = startCapture();
+  const fakeExecutor = fakeChecksExecutor([[PASS_CHECK]], capture.events);
+  try {
+    const report = await sdwShipPr.runShipPr({
+      projectRoot: tmpDir,
+      config,
+      head: 'develop',
+      base: 'master',
+      maxIterations: 1,
+      pollIntervalMs: 0
+    }, fakeExecutor);
+
+    const testCallIndex = capture.events.findIndex(e => e.type === 'call' && e.cmd === 'npm test');
+    assert.ok(testCallIndex > 0, 'The pre-PR test gate executed the configured test command');
+    const announcement = capture.events.slice(0, testCallIndex).find(e =>
+      (e.type === 'log' || e.type === 'warn')
+      && /(runAllTests|test gate|test suite|running tests)/i.test(e.line)
+      && /(expect\w*|approx\w*|about|typically|usually|up to|budget|minute|mins?\b|seconds?\b|secs?\b)/i.test(e.line)
+    );
+    assert.ok(announcement, 'The gate logs that it is running, with an expected duration, before executing the test command');
+    assert.ok(report.prePrBoard.some(row => row.check === 'tests' && row.status === 'pass'), 'The annotated gate still records its real outcome');
+  } finally {
+    capture.restore();
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00132 AC3: progress logging preserves the maximum convergence rounds bound', { timeout: 30000 }, async () => {
+  const { tmpDir, config } = setupTestWorkspace();
+  const capture = startCapture();
+  const fakeExecutor = fakeChecksExecutor([[PENDING_CHECK]], capture.events);
+  try {
+    const report = await sdwShipPr.runShipPr({
+      projectRoot: tmpDir,
+      config,
+      head: 'develop',
+      base: 'master',
+      maxIterations: 2,
+      pollIntervalMs: 50,
+      checksStartTimeoutMs: 1000,
+      checksStartIntervalMs: 10
+    }, fakeExecutor);
+
+    assert.strictEqual(report.reviewConvergence.rounds, 2, 'Convergence stops at the configured maximum rounds');
+    assert.strictEqual(report.reviewConvergence.converged, false, 'Pending checks never converge');
+    assert.strictEqual(report.shipStatus, 'review_pending');
+  } finally {
+    capture.restore();
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00132 AC3: progress logging preserves the non-zero confirmation settle', { timeout: 30000 }, async () => {
+  const { tmpDir, config } = setupTestWorkspace();
+  const capture = startCapture();
+  const fakeExecutor = fakeChecksExecutor([[PASS_CHECK]], capture.events);
+  try {
+    const startedAt = Date.now();
+    const report = await sdwShipPr.runShipPr({
+      projectRoot: tmpDir,
+      config,
+      head: 'develop',
+      base: 'master',
+      maxIterations: 1,
+      pollIntervalMs: 50,
+      checksStartTimeoutMs: 1000,
+      checksStartIntervalMs: 10
+    }, fakeExecutor);
+    const elapsedMs = Date.now() - startedAt;
+
+    assert.strictEqual(report.reviewConvergence.converged, true, 'A stable all-pass snapshot converges');
+    assert.ok(elapsedMs >= 900, `The confirmation settle still waits at least max(pollIntervalMs, 1000) ms before the confirmation snapshot (elapsed ${elapsedMs}ms)`);
+  } finally {
+    capture.restore();
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00132 AC3: progress logging preserves the bounded merge settle timeout', { timeout: 30000 }, async () => {
+  const { tmpDir, config } = setupTestWorkspace();
+  const capture = startCapture();
+  const mergeEvents = [];
+  const baseExecutor = fakeChecksExecutor([[PASS_CHECK], [PASS_CHECK], [PENDING_CHECK]], capture.events);
+  const fakeExecutor = (cmd) => {
+    if (cmd.includes('gh pr merge')) {
+      mergeEvents.push(cmd);
+      capture.events.push({ type: 'call', cmd });
+      return '';
+    }
+    return baseExecutor(cmd);
+  };
+  try {
+    const startedAt = Date.now();
+    const report = await sdwShipPr.runShipPr({
+      projectRoot: tmpDir,
+      config,
+      head: 'develop',
+      base: 'master',
+      maxIterations: 1,
+      pollIntervalMs: 0,
+      merge: true,
+      mergePollIntervalMs: 1000,
+      mergeSettleTimeoutMs: 1200
+    }, fakeExecutor);
+    const elapsedMs = Date.now() - startedAt;
+
+    assert.ok(elapsedMs < 15000, `The merge settle wait stays bounded by mergeSettleTimeoutMs (elapsed ${elapsedMs}ms)`);
+    assert.strictEqual(mergeEvents.length, 1, 'The merge gate is reached and attempted once');
+    assert.strictEqual(report.merge.status, 'awaiting_merge', 'Unsettled required checks at the bound stay awaiting_merge');
+    assert.strictEqual(report.shipStatus, 'awaiting_merge');
+    assert.strictEqual(report.success, false);
+  } finally {
+    capture.restore();
+    fs.rmSync(tmpDir, { recursive: true, force: true });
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
