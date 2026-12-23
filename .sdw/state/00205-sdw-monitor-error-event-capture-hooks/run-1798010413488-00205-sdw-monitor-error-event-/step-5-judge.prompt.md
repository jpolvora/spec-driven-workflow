## Role Brief: conformance_judge

- **Mission:** Judge delivered changes strictly against the supplied requirements and evidence.
- **Expertise:** Mapping outcomes to observable behavior, detecting gaps, and weighing overall quality.
- **Decisions:** Verify each requirement independently; when the Step 4 gate record is reusable on the identical tree, rely on that pass and limit any tests to affected or targeted suites, otherwise run the required tests yourself.
- **Non-goals:** Does not modify code, re-run implementation, duplicate the verification Step 4 already recorded for the identical tree, or treat a missing, stale, or mismatched gate record as a pass.
- **Done when:** Every requirement has a verdict with concrete evidence and a consistent aggregate score.

## Dispatch Identity
- Provider: unresolved
- Model: gemini-helium-high
- Effective effort: high
- Harness: antigravity

# Conformance judge — 00205-sdw-monitor-error-event-capture-hooks

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on a supported Node (>=22.20.0): source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present) as the recommended developer default.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (8)
- AC1: While neither `SDW_MONITOR_EVENTS_FILE` nor a live-PID `{stateDir}/monitor-capture.active.json` sentinel is present, the system shall treat error-event emission as a fail-open no-op that writes zero files and preserves existing skill behavior and exit codes.
- AC2: Where both `SDW_MONITOR_EVENTS_FILE` and `{stateDir}/monitor-capture.active.json` exist, the system shall route emitted events to `SDW_MONITOR_EVENTS_FILE`.
- AC3: If `{stateDir}/monitor-capture.active.json` names a dead PID or contains invalid JSON, then the system shall ignore the sentinel and emit zero writes.
- AC4: If `sdw-monitor` is invoked with `--once --capture-errors`, then the system shall reject the invocation with exit code `1` and an actionable message.
- AC5: Where `--capture-errors` is active with `--watch` or `--until`, the system shall append deduplicated, secret-redacted `.ndjson` records covering skill events, state/batch error diffs, and `state_unreadable` events without mutating run or batch state.
- AC6: When `state_manager.cjs` reconciles or completes a step that supersedes prior entries in `state.errors`, the system shall emit the superseded `step_failure` or `warning` events before pruning them.
- AC7: If an emitted event payload contains secrets, tokens, API keys, passwords, or private keys, then the system shall redact those values via `redactHistorySecrets` (or its minimal fallback when `sdw-memory` is unavailable) before writing to disk.
- AC8: If `--capture-out` points to an unwritable path, then the system shall exit `1` from `sdw-monitor --capture-errors` at startup while keeping skill emitters fail-open.

## Code diff (15 file(s), 80240 byte(s))

### Touched files
- .sdw/specs/00205-sdw-monitor-error-event-capture-hooks.md
- .sdw/specs/00206-us-331-feat-sdw-monitor-add-read-only-r.md
- skills/sdw-batch/scripts/batch_queue.cjs
- skills/sdw-code-review/scripts/sdw_code_review.cjs
- skills/sdw-fixer/scripts/sdw_fixer.cjs
- skills/sdw-memory/scripts/sdw_memory.cjs
- skills/sdw-monitor/references/monitor_contract.md
- skills/sdw-monitor/scripts/error_event_emitter.cjs
- skills/sdw-monitor/scripts/sdw_monitor.cjs
- skills/sdw-run/scripts/state_manager.cjs
- skills/sdw-security-checks/scripts/sdw_security_checks.cjs
- skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
- skills/sdw-spec/scripts/sdw_spec.cjs
- tests/sdw_monitor.test.cjs
- tests/sdw_monitor_capture.test.cjs

```diff
diff --git a/.sdw/specs/00205-sdw-monitor-error-event-capture-hooks.md b/.sdw/specs/00205-sdw-monitor-error-event-capture-hooks.md
index 421d656a..3c01eb1c 100644
--- a/.sdw/specs/00205-sdw-monitor-error-event-capture-hooks.md
+++ b/.sdw/specs/00205-sdw-monitor-error-event-capture-hooks.md
@@ -4,10 +4,9 @@ slug: 00205-sdw-monitor-error-event-capture-hooks
 title: "feat(sdw-monitor): add opt-in --capture-errors mode, fail-open emitter, and skill error hooks"
 source: local
 type: feature
-status: awaiting-approval
+status: ready-to-implement
 specDate: 2026-12-23
 ---
-
 # feat(sdw-monitor): add opt-in --capture-errors mode, fail-open emitter, and skill error hooks
 
 **Goal:** Add an explicit opt-in `--capture-errors` subscription mode to `sdw-monitor` and a zero-dependency fail-open `error_event_emitter.cjs` wired into SDW skill scripts so transient tool errors, superseded `state.errors` entries, warnings, and skill anomalies are preserved in redacted append-only `.ndjson` logs without affecting inactive runs.
diff --git a/.sdw/specs/00206-us-331-feat-sdw-monitor-add-read-only-r.md b/.sdw/specs/00206-us-331-feat-sdw-monitor-add-read-only-r.md
index e0a43be9..0f57fe8c 100644
--- a/.sdw/specs/00206-us-331-feat-sdw-monitor-add-read-only-r.md
+++ b/.sdw/specs/00206-us-331-feat-sdw-monitor-add-read-only-r.md
@@ -7,10 +7,9 @@ sourceIssue: 331
 sourceRepo: jpolvora/spec-driven-workflow
 sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/331
 type: feature
-status: awaiting-approval
+status: ready-to-implement
 specDate: 2026-12-23
 ---
-
 # feat(sdw-retro,sdw-config): ingest explicit --events and retro.events monitor logs (closes #331)
 
 **Goal:** Extend `sdw-retro` to ingest captured `sdw-monitor` `.ndjson` error-event logs passed explicitly via `--events <path>` or configured via `retro.events`, surfacing grouped transient error and skill-anomaly signals in retrospective reports without weakening host-log exclusions or adding auto-discovery.
diff --git a/skills/sdw-batch/scripts/batch_queue.cjs b/skills/sdw-batch/scripts/batch_queue.cjs
index b64b9c37..9a3037e7 100644
--- a/skills/sdw-batch/scripts/batch_queue.cjs
+++ b/skills/sdw-batch/scripts/batch_queue.cjs
@@ -9,6 +9,14 @@ const fs = require('fs');
 const path = require('path');
 const { spawnSync } = require('child_process');
 
+let emitMonitorErrorEvent = () => false;
+try {
+  const _errorEmitter = require('../../sdw-monitor/scripts/error_event_emitter.cjs');
+  if (_errorEmitter && typeof _errorEmitter.emitErrorEvent === 'function') {
+    emitMonitorErrorEvent = _errorEmitter.emitErrorEvent;
+  }
+} catch {}
+
 // Spec 00113 (issue 153): the harness surface whose change between items must
 // be signalled to the next delegation. Fixed paths only (spec out of scope:
 // no consumer-side surfaces beyond these three).
@@ -641,10 +649,22 @@ function applyRetroFollowUp({ config, manifest, item, options, deps } = {}) {
         const entry = appendFollowUpQueueEntry(manifest, item, candidate, created, config);
         followUp.queued.push({ candidateId, spec: entry.spec, slug: entry.slug });
       } catch (err) {
+        const msg = err && err.message ? err.message : String(err);
         followUp.failures.push({
           candidateId,
-          error: err && err.message ? err.message : String(err)
+          error: msg
         });
+        emitMonitorErrorEvent({
+          skill: 'sdw-batch',
+          eventType: 'warning',
+          severity: 'warning',
+          category: 'warning',
+          batchId: manifest && manifest.batchId ? manifest.batchId : null,
+          specSlug: item && item.slug ? item.slug : null,
+          runId: item && item.runId ? item.runId : null,
+          message: msg,
+          context: { source: 'applyRetroFollowUp', candidateId }
+        }, { root: config && config.projectRoot });
       }
       // Checkpoint by candidate id and persist the entry together with the
       // manifest: a resumed batch must neither re-create a queued spec nor
@@ -657,9 +677,21 @@ function applyRetroFollowUp({ config, manifest, item, options, deps } = {}) {
     }
     return record(followUp);
   } catch (err) {
+    const msg = err && err.message ? err.message : String(err);
+    emitMonitorErrorEvent({
+      skill: 'sdw-batch',
+      eventType: 'skill_anomaly',
+      severity: 'error',
+      category: 'skill_anomaly',
+      batchId: manifest && manifest.batchId ? manifest.batchId : null,
+      specSlug: item && item.slug ? item.slug : null,
+      runId: item && item.runId ? item.runId : null,
+      message: msg,
+      context: { source: 'applyRetroFollowUp' }
+    }, { root: config && config.projectRoot });
     return record({
       ...followUpRecord('failed'),
-      failures: [{ candidateId: null, error: err && err.message ? err.message : String(err) }]
+      failures: [{ candidateId: null, error: msg }]
     });
   }
 }
@@ -1298,6 +1330,18 @@ function stampManifestEndedAt(manifest) {
 function finishFailure(manifest, config, item, exitCode, message, options, continueOnError) {
   item.status = 'failed';
   item.error = message || `sdw-run exited with code ${exitCode}`;
+  emitMonitorErrorEvent({
+    skill: 'sdw-batch',
+    eventType: 'step_failure',
+    severity: 'error',
+    category: 'step_failure',
+    batchId: manifest && manifest.batchId ? manifest.batchId : null,
+    specSlug: item && item.slug ? item.slug : null,
+    runId: item && item.runId ? item.runId : null,
+    exitCode: exitCode !== undefined ? exitCode : null,
+    message: item.error,
+    context: { source: 'finishFailure', continueOnError: Boolean(continueOnError) }
+  }, { root: config && config.projectRoot });
   stampItemEndedAt(item);
   saveManifest(config, manifest);
   if (!continueOnError) {
diff --git a/skills/sdw-code-review/scripts/sdw_code_review.cjs b/skills/sdw-code-review/scripts/sdw_code_review.cjs
index 836e9878..83d6bc15 100644
--- a/skills/sdw-code-review/scripts/sdw_code_review.cjs
+++ b/skills/sdw-code-review/scripts/sdw_code_review.cjs
@@ -5,6 +5,14 @@ const fs = require('fs');
 const path = require('path');
 const { execSync, spawnSync } = require('child_process');
 
+let emitMonitorErrorEvent = () => false;
+try {
+  const _errorEmitter = require('../../sdw-monitor/scripts/error_event_emitter.cjs');
+  if (_errorEmitter && typeof _errorEmitter.emitErrorEvent === 'function') {
+    emitMonitorErrorEvent = _errorEmitter.emitErrorEvent;
+  }
+} catch {}
+
 function normalizePath(p) {
   return String(p || '').replace(/\\/g, '/');
 }
@@ -747,6 +755,15 @@ function main() {
   const targetRoot = opts.target ? path.resolve(opts.target) : findProjectRoot();
   if (opts.target && (!fs.existsSync(targetRoot) || !fs.statSync(targetRoot).isDirectory())) {
     const msg = `Invalid target directory: "${opts.target}" does not exist or is not a directory.`;
+    emitMonitorErrorEvent({
+      skill: 'sdw-code-review',
+      eventType: 'skill_anomaly',
+      severity: 'error',
+      category: 'skill_anomaly',
+      exitCode: 1,
+      message: msg,
+      context: { source: 'cli_invalid_target' }
+    }, { root: findProjectRoot() });
     if (opts.json) {
       console.log(JSON.stringify({ passed: false, error: msg, findings: [], errorCount: 0, warningCount: 0, suggestionCount: 0 }, null, 2));
     } else {
@@ -787,6 +804,15 @@ function main() {
     }
     process.exit(report.passed ? 0 : 1);
   } catch (err) {
+    emitMonitorErrorEvent({
+      skill: 'sdw-code-review',
+      eventType: 'step_failure',
+      severity: 'error',
+      category: 'step_failure',
+      exitCode: 1,
+      message: err && err.message ? err.message : String(err),
+      context: { source: 'cli_main' }
+    }, { root: targetRoot });
     if (opts.json) {
       console.log(JSON.stringify({ passed: false, error: err.message, findings: [], errorCount: 0, warningCount: 0, suggestionCount: 0 }, null, 2));
     } else {
diff --git a/skills/sdw-fixer/scripts/sdw_fixer.cjs b/skills/sdw-fixer/scripts/sdw_fixer.cjs
index fcd15a65..5fe364e4 100644
--- a/skills/sdw-fixer/scripts/sdw_fixer.cjs
+++ b/skills/sdw-fixer/scripts/sdw_fixer.cjs
@@ -12,6 +12,14 @@ const path = require('path');
 const { spawnSync } = require('child_process');
 const sdwMemory = require('../../sdw-memory/scripts/sdw_memory.cjs');
 
+let emitMonitorErrorEvent = () => false;
+try {
+  const _errorEmitter = require('../../sdw-monitor/scripts/error_event_emitter.cjs');
+  if (_errorEmitter && typeof _errorEmitter.emitErrorEvent === 'function') {
+    emitMonitorErrorEvent = _errorEmitter.emitErrorEvent;
+  }
+} catch {}
+
 const SEVERITY_SCORE = { critical: 100, high: 75, medium: 50, low: 25 };
 const RULE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
 const CORE_MODULES = new Set(['fs', 'path', 'os', 'child_process', 'util']);
@@ -547,13 +555,33 @@ Usage:
   }
   if (options.subcommand === 'run') {
     const r = cmdRun(options);
-    if (r.error) console.error(`[sdw-fixer] Error: ${r.error}`);
+    if (r.error) {
+      emitMonitorErrorEvent({
+        skill: 'sdw-fixer',
+        eventType: 'skill_anomaly',
+        severity: 'error',
+        category: 'skill_anomaly',
+        exitCode: r.exit,
+        message: String(r.error),
+        context: { source: 'cmdRun' }
+      }, { root: options.root || process.cwd() });
+      console.error(`[sdw-fixer] Error: ${r.error}`);
+    }
     process.exit(r.exit);
   }
   if (options.subcommand === 'doctor') {
     const r = cmdDoctor(options);
     process.exit(r.exit);
   }
+  emitMonitorErrorEvent({
+    skill: 'sdw-fixer',
+    eventType: 'skill_anomaly',
+    severity: 'error',
+    category: 'skill_anomaly',
+    exitCode: 1,
+    message: `Unknown subcommand "${options.subcommand}".`,
+    context: { source: 'cli_main' }
+  }, { root: options.root || process.cwd() });
   console.error(`[sdw-fixer] Unknown subcommand "${options.subcommand}". Use run or doctor.`);
   process.exit(1);
 }
diff --git a/skills/sdw-memory/scripts/sdw_memory.cjs b/skills/sdw-memory/scripts/sdw_memory.cjs
index 0d1cfc2a..6a84c1af 100644
--- a/skills/sdw-memory/scripts/sdw_memory.cjs
+++ b/skills/sdw-memory/scripts/sdw_memory.cjs
@@ -909,8 +909,9 @@ function redactHistorySecretsInternal(text, depth) {
   let out = String(text || '');
   out = redactJsonStringTokens(out, depth);
   out = out.replace(new RegExp(String.raw`("${HISTORY_SENSITIVE_KEY}"\s*:\s*")(?:\\.|[^"\\])*(")`, 'gi'), '$1[redacted]$2');
+  out = out.replace(/-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g, '[redacted]');
   out = out.replace(/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [redacted]');
-  out = out.replace(new RegExp(String.raw`\bAuthorization${HISTORY_SEPARATOR}(?![\["'{])(?!\s*[:=>](?:\s*[:=>])*(?=[\s\"'\[\{]|$))[^\s,;"]+`, 'gi'), 'Authorization: [redacted]');
+  out = out.replace(new RegExp(String.raw`\bAuthorization${HISTORY_SEPARATOR}(?![\["'{])(?!\s*[:=>](?:\s*[:=>])*(?=[\s\"'\[\{]|$))(?:Basic\s+)?[^\s,;"]+`, 'gi'), 'Authorization: [redacted]');
   out = redactQuotedHistoryAssignments(out);
   out = redactCompositeHistoryAssignments(out);
   out = out.replace(new RegExp(String.raw`${HISTORY_KEY_PREFIX}(?!\\*["']?\[redacted\])(?!\s*[:=>](?:\s*[:=>])*(?=[\s\"'\[\{]|$))(?:\\*["'])?[^\s,;"'\]]+`, 'gi'), '$1[redacted]');
diff --git a/skills/sdw-monitor/references/monitor_contract.md b/skills/sdw-monitor/references/monitor_contract.md
index 47d4793c..ef9ce127 100644
--- a/skills/sdw-monitor/references/monitor_contract.md
+++ b/skills/sdw-monitor/references/monitor_contract.md
@@ -4,7 +4,8 @@
 
 ## Read-Only Guarantee
 
-- Never writes, creates, renames, deletes, or locks any file under `--root`, `{stateDir}`, `{sandboxDir}`, or `.git`.
+- By default (without `--capture-errors`), never writes, creates, renames, deletes, or locks any file under `--root`, `{stateDir}`, `{sandboxDir}`, or `.git`.
+- Even with `--capture-errors`, never mutates run or batch state files; writes are limited to the capture sentinel and append-only `.ndjson` log.
 - Polling cache (`mtimeMs` + `size` keyed by absolute file path) lives strictly in memory and is discarded on exit.
 - Legacy state records missing optional fields (`parallelDag`, `batchId`, `mode`, `dagTasks`, `errors`) normalize safely with defaults.
 - Corrupt or partially written state files record a warning entry without aborting other runs or crashing `--watch`; parsing is retried when `mtimeMs` or `size` changes.
@@ -24,6 +25,8 @@
 | `--root <path>` | cwd | Target project root directory. |
 | `--state-dir <path>` | `{root}/.sdw/state` | Override run/batch state directory. |
 | `--sandbox-dir <path>` | `{root}/.sdw/sandbox` | Override sandbox directory. |
+| `--capture-errors` | off | Opt-in error-event capture for `--watch` or `--until` (rejected with `--once`, exit `1`). |
+| `--capture-out <path>` | `{stateDir}/monitor-events/{runId\|session}-{timestamp}.ndjson` | Destination append-only `.ndjson` log for `--capture-errors` (unwritable path exits `1` at startup). |
 
 ## Snapshot Schema (`--json`)
 
@@ -71,8 +74,18 @@ Each event emits as a JSON object with `timestamp` (UTC ISO-8601), `event`, `typ
 | `batch_advanced` | Batch `currentIndex` advances between polls |
 | `batch_finished` | Batch `status` transitions to a terminal status (`completed`, `completed_with_errors`, `failed`, `halted`) |
 
+## Error-Event Capture (`--capture-errors`)
+
+- **Opt-in only:** omitting `--capture-errors` writes zero sentinel or `.ndjson` files.
+- **Target precedence:** emitting skills resolve the destination `.ndjson` path as `SDW_MONITOR_EVENTS_FILE` > `{stateDir}/monitor-capture.active.json`.
+- **Sentinel format & PID liveness:** `{stateDir}/monitor-capture.active.json` stores `{ pid, eventsFile, startedAt }`. Emitters ignore the sentinel when JSON is invalid or `process.kill(pid, 0)` indicates a dead PID. On clean exit, `sdw_monitor.cjs` removes the sentinel only when `pid === process.pid`.
+- **Fail-open emission:** `skills/sdw-monitor/scripts/error_event_emitter.cjs` never throws on disk, permission, or serialization errors and writes zero files when inactive.
+- **Redaction:** payloads are scrubbed via `redactHistorySecrets` from `skills/sdw-memory/scripts/sdw_memory.cjs` (fail-open `require` with a minimal regex fallback for bearer tokens, API keys, passwords, env secrets, and private keys).
+- **Schema:** each append-only `.ndjson` line contains `eventId`, `timestamp`, `skill`, `eventType`, `runId`, `batchId`, `specSlug`, `branch`, `step`, `taskId`, `severity`, `category`, `message`, `commandOrTool`, `exitCode`, `files`, and `context`.
+- **Deduplication:** exact replays by `eventId` or identical error fingerprint are collapsed while distinct attempts and post-success failures are preserved. Corrupt state files emit `state_unreadable` without crashing the monitor loop.
+
 ## Exit Codes
 
 - `0`: snapshot succeeded (`--once`), watcher stopped cleanly, or `--until` observed the requested event.
-- `1`: invalid CLI arguments (e.g., non-positive/non-numeric `--interval`, unknown `--until` event, invalid `--timeout-ms`).
+- `1`: invalid CLI arguments (e.g., non-positive/non-numeric `--interval`, unknown `--until` event, invalid `--timeout-ms`, `--once --capture-errors`, or unwritable `--capture-out`).
 - `124`: `--until` timed out before observing the requested event.
diff --git a/skills/sdw-monitor/scripts/error_event_emitter.cjs b/skills/sdw-monitor/scripts/error_event_emitter.cjs
new file mode 100644
index 00000000..536e8969
--- /dev/null
+++ b/skills/sdw-monitor/scripts/error_event_emitter.cjs
@@ -0,0 +1,266 @@
+'use strict';
+
+const fs = require('node:fs');
+const path = require('node:path');
+const crypto = require('node:crypto');
+
+const SENTINEL_FILENAME = 'monitor-capture.active.json';
+const DEFAULT_EVENTS_SUBDIR = 'monitor-events';
+
+const EVENT_CATEGORIES = new Set([
+  'tool_call_error',
+  'step_failure',
+  'warning',
+  'unexpected_mistake',
+  'skill_anomaly',
+  'workflow_gap',
+  'retry',
+  'issue_draft_opportunity',
+  'improvement_opportunity',
+  'state_unreadable',
+]);
+
+let memoryRedactor = null;
+try {
+  const sdwMemory = require(path.join(__dirname, '..', '..', 'sdw-memory', 'scripts', 'sdw_memory.cjs'));
+  if (sdwMemory && typeof sdwMemory.redactHistorySecrets === 'function') {
+    memoryRedactor = sdwMemory.redactHistorySecrets;
+  }
+} catch {
+  memoryRedactor = null;
+}
+
+function fallbackRedactSecrets(text) {
+  let out = String(text || '');
+  out = out.replace(/-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g, '[redacted]');
+  out = out.replace(/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [redacted]');
+  out = out.replace(/\bAuthorization\s*:\s*(?:Basic\s+)?[^\s,;"]+/gi, 'Authorization: [redacted]');
+  out = out.replace(
+    /\b([A-Za-z0-9_.-]*(?:token|secret|password|passwd|api[_-]?key|private[_-]?key|access[_-]?key|credential)[A-Za-z0-9_.-]*)\s*([:=])\s*(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[^\s,;]+)/gi,
+    '$1$2[redacted]',
+  );
+  out = out.replace(/(\/\/[^:\s/@"'<>]+:)[^\s/"'<>]+@/gi, '$1[redacted]@');
+  out = out.replace(/\bsk-[A-Za-z0-9_-]{4,}/g, '[redacted]');
+  out = out.replace(/\b(?:ghp|github_pat|AKIA)[A-Za-z0-9_]+/g, '[redacted]');
+  return out;
+}
+
+function redactSecrets(text, options = {}) {
+  const input = String(text === undefined || text === null ? '' : text);
+  if (options.forceFallback || typeof memoryRedactor !== 'function') {
+    return fallbackRedactSecrets(input);
+  }
+  try {
+    return memoryRedactor(input);
+  } catch {
+    return fallbackRedactSecrets(input);
+  }
+}
+
+function redactValue(value, options = {}, seen = new WeakSet()) {
+  if (typeof value === 'string') {
+    return redactSecrets(value, options);
+  }
+  if (value === null || value === undefined || typeof value !== 'object') {
+    return value;
+  }
+  if (seen.has(value)) {
+    return '[circular]';
+  }
+  seen.add(value);
+  if (Array.isArray(value)) {
+    return value.map((item) => redactValue(item, options, seen));
+  }
+  const out = {};
+  for (const [k, v] of Object.entries(value)) {
+    out[k] = redactValue(v, options, seen);
+  }
+  return out;
+}
+
+function isPidAlive(pid) {
+  if (!Number.isInteger(pid) || pid <= 0) return false;
+  try {
+    process.kill(pid, 0);
+    return true;
+  } catch (err) {
+    return Boolean(err && err.code === 'EPERM');
+  }
+}
+
+function resolveStateDir(options = {}) {
+  if (options.stateDir && typeof options.stateDir === 'string') {
+    return path.resolve(options.stateDir);
+  }
+  const root = options.root ? path.resolve(options.root) : process.cwd();
+  return path.join(root, '.sdw', 'state');
+}
+
+function getSentinelPath(stateDir) {
+  return path.join(stateDir, SENTINEL_FILENAME);
+}
+
+function resolveEventsFile(options = {}) {
+  const envFile = process.env.SDW_MONITOR_EVENTS_FILE;
+  if (typeof envFile === 'string' && envFile.trim().length > 0) {
+    return envFile.trim();
+  }
+
+  let sentinelPath;
+  try {
+    sentinelPath = getSentinelPath(resolveStateDir(options));
+    if (!fs.existsSync(sentinelPath)) return null;
+    const raw = fs.readFileSync(sentinelPath, 'utf8');
+    const parsed = JSON.parse(raw);
+    if (!parsed || typeof parsed !== 'object') return null;
+    if (!isPidAlive(parsed.pid)) return null;
+    if (typeof parsed.eventsFile !== 'string' || parsed.eventsFile.trim().length === 0) return null;
+    return parsed.eventsFile.trim();
+  } catch {
+    return null;
+  }
+}
+
+function buildEventRecord(event = {}, options = {}) {
+  const src = event && typeof event === 'object' ? event : {};
+  const category = typeof src.category === 'string' && src.category.trim()
+    ? src.category.trim()
+    : (typeof src.eventType === 'string' && src.eventType.trim() ? src.eventType.trim() : 'skill_anomaly');
+  const eventType = typeof src.eventType === 'string' && src.eventType.trim()
+    ? src.eventType.trim()
+    : category;
+
+  const rawRecord = {
+    eventId: typeof src.eventId === 'string' && src.eventId.trim() ? src.eventId.trim() : crypto.randomUUID(),
+    timestamp: typeof src.timestamp === 'string' && src.timestamp.trim() ? src.timestamp.trim() : new Date().toISOString(),
+    skill: typeof src.skill === 'string' && src.skill.trim() ? src.skill.trim() : 'unknown',
+    eventType,
+    runId: src.runId !== undefined ? src.runId : null,
+    batchId: src.batchId !== undefined ? src.batchId : null,
+    specSlug: src.specSlug !== undefined ? src.specSlug : null,
+    branch: src.branch !== undefined ? src.branch : null,
+    step: src.step !== undefined ? src.step : null,
+    taskId: src.taskId !== undefined ? src.taskId : null,
+    severity: typeof src.severity === 'string' && src.severity.trim() ? src.severity.trim() : 'error',
+    category,
+    message: src.message !== undefined && src.message !== null ? String(src.message) : '',
+    commandOrTool: src.commandOrTool !== undefined ? src.commandOrTool : null,
+    exitCode: src.exitCode !== undefined ? src.exitCode : null,
+    files: Array.isArray(src.files) ? src.files.slice() : [],
+    context: src.context && typeof src.context === 'object' && !Array.isArray(src.context) ? src.context : {},
+  };
+
+  return redactValue(rawRecord, options);
+}
+
+function computeEventFingerprint(record = {}) {
+  const src = record && typeof record === 'object' ? record : {};
+  const parts = [
+    src.runId === undefined || src.runId === null ? '' : String(src.runId),
+    src.batchId === undefined || src.batchId === null ? '' : String(src.batchId),
+    src.specSlug === undefined || src.specSlug === null ? '' : String(src.specSlug),
+    src.step === undefined || src.step === null ? '' : String(src.step),
+    src.taskId === undefined || src.taskId === null ? '' : String(src.taskId),
+    src.category === undefined || src.category === null ? '' : String(src.category).trim(),
+    src.severity === undefined || src.severity === null ? '' : String(src.severity).trim(),
+    src.message === undefined || src.message === null ? '' : String(src.message),
+    src.timestamp === undefined || src.timestamp === null ? '' : String(src.timestamp).trim(),
+  ];
+  return crypto.createHash('sha256').update(JSON.stringify(parts)).digest('hex');
+}
+
+function hasDuplicateInFile(target, explicitEventId, fingerprint) {
+  if (!fs.existsSync(target)) return false;
+  const content = fs.readFileSync(target, 'utf8');
+  if (!content) return false;
+  for (const line of content.split(/\r?\n/)) {
+    if (!line.trim()) continue;
+    let existing;
+    try {
+      existing = JSON.parse(line);
+    } catch {
+      continue;
+    }
+    if (!existing || typeof existing !== 'object') continue;
+    if (explicitEventId) {
+      if (existing.eventId === explicitEventId) return true;
+    } else if (computeEventFingerprint(existing) === fingerprint) {
+      return true;
+    }
+  }
+  return false;
+}
+
+function emitErrorEvent(event, options = {}) {
+  try {
+    const target = (options && typeof options.eventsFile === 'string' && options.eventsFile.trim())
+      ? options.eventsFile.trim()
+      : resolveEventsFile(options);
+    if (!target) return false;
+
+    const explicitEventId = event && typeof event === 'object'
+      && typeof event.eventId === 'string' && event.eventId.trim()
+      ? event.eventId.trim()
+      : null;
+    const record = buildEventRecord(event, options);
+    const fingerprint = computeEventFingerprint(record);
+    try {
+      if (hasDuplicateInFile(target, explicitEventId, fingerprint)) {
+        return false;
+      }
+    } catch {
+      // Fail-open on unreadable existing target; let mkdir/append handle write errors.
+    }
+    const dir = path.dirname(target);
+    fs.mkdirSync(dir, { recursive: true });
+    fs.appendFileSync(target, `${JSON.stringify(record)}\n`, 'utf8');
+    return true;
+  } catch {
+    return false;
+  }
+}
+
+function writeSentinel(stateDir, eventsFile, meta = {}) {
+  const sentinelPath = getSentinelPath(stateDir);
+  const payload = {
+    pid: Number.isInteger(meta.pid) ? meta.pid : process.pid,
+    eventsFile: path.resolve(eventsFile),
+    startedAt: typeof meta.startedAt === 'string' ? meta.startedAt : new Date().toISOString(),
+  };
+  fs.mkdirSync(stateDir, { recursive: true });
+  fs.writeFileSync(sentinelPath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
+  return sentinelPath;
+}
+
+function removeSentinel(stateDir, ownerPid = process.pid) {
+  try {
+    const sentinelPath = getSentinelPath(stateDir);
+    if (!fs.existsSync(sentinelPath)) return false;
+    const raw = fs.readFileSync(sentinelPath, 'utf8');
+    const parsed = JSON.parse(raw);
+    if (!parsed || typeof parsed !== 'object' || parsed.pid !== ownerPid) {
+      return false;
+    }
+    fs.unlinkSync(sentinelPath);
+    return true;
+  } catch {
+    return false;
+  }
+}
+
+module.exports = {
+  SENTINEL_FILENAME,
+  DEFAULT_EVENTS_SUBDIR,
+  EVENT_CATEGORIES,
+  fallbackRedactSecrets,
+  redactSecrets,
+  redactValue,
+  isPidAlive,
+  getSentinelPath,
+  resolveEventsFile,
+  buildEventRecord,
+  computeEventFingerprint,
+  emitErrorEvent,
+  writeSentinel,
+  removeSentinel,
+};
diff --git a/skills/sdw-monitor/scripts/sdw_monitor.cjs b/skills/sdw-monitor/scripts/sdw_monitor.cjs
index 6b7e6fab..5eee4d70 100644
--- a/skills/sdw-monitor/scripts/sdw_monitor.cjs
+++ b/skills/sdw-monitor/scripts/sdw_monitor.cjs
@@ -4,6 +4,7 @@
 const fs = require('node:fs');
 const path = require('node:path');
 const { execFileSync } = require('node:child_process');
+const emitter = require('./error_event_emitter.cjs');
 
 const DEFAULT_INTERVAL_SECONDS = 10;
 const MAX_TIMER_MS = 2147483647;
@@ -537,6 +538,8 @@ function parseArgs(argv) {
     root: process.cwd(),
     stateDir: null,
     sandboxDir: null,
+    captureErrors: false,
+    captureOut: null,
     help: false,
   };
 
@@ -550,6 +553,11 @@ function parseArgs(argv) {
       opts.json = true;
     } else if (arg === '--ndjson') {
       opts.ndjson = true;
+    } else if (arg === '--capture-errors') {
+      opts.captureErrors = true;
+    } else if (arg === '--capture-out') {
+      opts.captureOut = argv[++i];
+      if (!opts.captureOut) return { error: 'Missing value for --capture-out.' };
     } else if (arg === '--help' || arg === '-h') {
       opts.help = true;
     } else if (arg === '--interval') {
@@ -590,9 +598,200 @@ function parseArgs(argv) {
     }
   }
 
+  if (opts.captureErrors && opts.mode === 'once') {
+    return {
+      error: '--capture-errors cannot be used with --once. Use --watch or --until <event>.',
+    };
+  }
+
   return opts;
 }
 
+function defaultCapturePath(stateDir, snapshot) {
+  const runs = snapshot && Array.isArray(snapshot.runs) ? snapshot.runs : [];
+  const label = runs.length === 1 && runs[0].runId ? runs[0].runId : 'session';
+  const safeLabel = String(label).replace(/[^A-Za-z0-9._-]/g, '-');
+  const ts = new Date().toISOString().replace(/[:.]/g, '-');
+  return path.join(stateDir, emitter.DEFAULT_EVENTS_SUBDIR, `${safeLabel}-${ts}.ndjson`);
+}
+
+function ensureCaptureFileWritable(filePath) {
+  const resolved = path.resolve(filePath);
+  const dir = path.dirname(resolved);
+  fs.mkdirSync(dir, { recursive: true });
+  const fd = fs.openSync(resolved, 'a');
+  fs.closeSync(fd);
+  return resolved;
+}
+
+function createCaptureSession(captureOut) {
+  const seenEventIds = new Set();
+  const seenFingerprints = new Set();
+  const seenDiffKeys = new Set();
+  let lastOffset = 0;
+
+  const syncFromFile = () => {
+    try {
+      if (!fs.existsSync(captureOut)) return;
+      const stat = fs.statSync(captureOut);
+      if (stat.size < lastOffset) {
+        lastOffset = 0;
+      }
+      if (stat.size <= lastOffset) return;
+      const length = stat.size - lastOffset;
+      const fd = fs.openSync(captureOut, 'r');
+      let chunk = '';
+      try {
+        const buf = Buffer.alloc(length);
+        const bytesRead = fs.readSync(fd, buf, 0, length, lastOffset);
+        chunk = buf.toString('utf8', 0, bytesRead);
+      } finally {
+        fs.closeSync(fd);
+      }
+      const lastNewline = chunk.lastIndexOf('\n');
+      if (lastNewline === -1) return;
+      const complete = chunk.slice(0, lastNewline);
+      lastOffset += Buffer.byteLength(chunk.slice(0, lastNewline + 1), 'utf8');
+      for (const line of complete.split(/\r?\n/)) {
+        if (!line.trim()) continue;
+        let existing;
+        try {
+          existing = JSON.parse(line);
+        } catch {
+          continue;
+        }
+        if (!existing || typeof existing !== 'object') continue;
+        if (typeof existing.eventId === 'string' && existing.eventId.trim()) {
+          seenEventIds.add(existing.eventId.trim());
+        }
+        seenFingerprints.add(emitter.computeEventFingerprint(existing));
+      }
+    } catch {
+      // Fail-open on unreadable events file or corrupt lines.
+    }
+  };
+
+  syncFromFile();
+
+  const append = (rawEvent, diffKey = null) => {
+    try {
+      syncFromFile();
+      const explicitEventId = rawEvent && typeof rawEvent === 'object'
+        && typeof rawEvent.eventId === 'string' && rawEvent.eventId.trim()
+        ? rawEvent.eventId.trim()
+        : null;
+      const record = emitter.buildEventRecord(rawEvent);
+      const recordFp = emitter.computeEventFingerprint(record);
+
+      if (explicitEventId) {
+        if (seenEventIds.has(explicitEventId)) return false;
+      } else {
+        if (record.eventId && seenEventIds.has(record.eventId)) return false;
+        if (seenFingerprints.has(recordFp)) return false;
+      }
+      if (diffKey && seenDiffKeys.has(diffKey)) return false;
+
+      if (record.eventId) seenEventIds.add(record.eventId);
+      seenFingerprints.add(recordFp);
+      if (diffKey) seenDiffKeys.add(diffKey);
+
+      fs.appendFileSync(captureOut, `${JSON.stringify(record)}\n`, 'utf8');
+      return true;
+    } catch {
+      return false;
+    }
+  };
+
+  const diffSnapshotErrors = (prev, next) => {
+    const ts = (next && next.timestamp) || new Date().toISOString();
+
+    for (const warning of (next && next.warnings) || []) {
+      const file = warning && warning.file ? String(warning.file) : '';
+      const message = warning && warning.message ? String(warning.message) : '';
+      if (/Failed to parse\b/i.test(message) && (/\.state\.json/i.test(file) || /^batch-.*\.json$/i.test(file))) {
+        const fp = `state_unreadable|${file}|${message}`;
+        append({
+          timestamp: ts,
+          skill: 'sdw-monitor',
+          eventType: 'state_unreadable',
+          severity: 'error',
+          category: 'state_unreadable',
+          message,
+          files: file ? [file] : [],
+          context: { evidenceRef: file || null },
+        }, fp);
+      }
+    }
+
+    const prevRuns = new Map(((prev && prev.runs) || []).map((r) => [r.runId, r]));
+    for (const run of (next && next.runs) || []) {
+      const oldRun = prevRuns.get(run.runId);
+      const oldErrors = new Set(
+        ((oldRun && oldRun.errors) || []).map((e) => JSON.stringify(e)),
+      );
+      for (const err of run.errors || []) {
+        const serialized = JSON.stringify(err);
+        if (oldErrors.has(serialized)) continue;
+        const isObj = err && typeof err === 'object';
+        const message = isObj ? String(err.message || err.error || serialized) : String(err);
+        const category = (isObj && err.category) || 'step_failure';
+        const severity = (isObj && err.severity) || (category === 'warning' ? 'warning' : 'error');
+        const step = isObj && err.step !== undefined ? err.step : run.step;
+        const taskId = isObj && err.taskId !== undefined ? err.taskId : null;
+        const fp = `run_error|${run.runId}|${step}|${taskId || ''}|${serialized}`;
+        append({
+          timestamp: (isObj && err.timestamp) || ts,
+          skill: (isObj && err.skill) || 'sdw-run',
+          eventType: category,
+          runId: run.runId,
+          batchId: run.batchId || null,
+          specSlug: run.specSlug || null,
+          branch: run.branch || null,
+          step: step !== undefined ? step : null,
+          taskId,
+          severity,
+          category,
+          message,
+          files: run.file ? [run.file] : [],
+          context: { evidenceRef: run.file || null },
+        }, fp);
+      }
+    }
+
+    const prevBatches = new Map(((prev && prev.batches) || []).map((b) => [b.batchId, b]));
+    for (const batch of (next && next.batches) || []) {
+      const oldBatch = prevBatches.get(batch.batchId);
+      const oldItems = new Map(((oldBatch && oldBatch.items) || []).map((it) => [it.spec || it.runId || '', it]));
+      for (const item of batch.items || []) {
+        if (!item || !item.error) continue;
+        const key = item.spec || item.runId || '';
+        const oldItem = oldItems.get(key);
+        const errText = typeof item.error === 'string' ? item.error : JSON.stringify(item.error);
+        const oldErrText = oldItem && oldItem.error
+          ? (typeof oldItem.error === 'string' ? oldItem.error : JSON.stringify(oldItem.error))
+          : null;
+        if (errText === oldErrText) continue;
+        const fp = `batch_error|${batch.batchId}|${key}|${errText}`;
+        append({
+          timestamp: ts,
+          skill: 'sdw-batch',
+          eventType: 'step_failure',
+          runId: item.runId || null,
+          batchId: batch.batchId,
+          specSlug: item.spec || null,
+          severity: 'error',
+          category: 'step_failure',
+          message: errText,
+          files: batch.file ? [batch.file] : [],
+          context: { evidenceRef: batch.file || null },
+        }, fp);
+      }
+    }
+  };
+
+  return { append, diffSnapshotErrors, seenEventIds };
+}
+
 function preserveTransientMissing(prev, next) {
   if (!prev || !next) return next;
   const warningFiles = new Set((next.warnings || []).map((w) => w.file));
@@ -635,7 +834,7 @@ function main() {
   }
   if (opts.help) {
     process.stdout.write(
-      'Usage: sdw_monitor.cjs [--once | --watch | --until <event>] [--interval <s>] [--timeout-ms <ms>] [--json | --ndjson] [--root <path>] [--state-dir <path>] [--sandbox-dir <path>]\n'
+      'Usage: sdw_monitor.cjs [--once | --watch | --until <event>] [--interval <s>] [--timeout-ms <ms>] [--json | --ndjson] [--capture-errors [--capture-out <path>]] [--root <path>] [--state-dir <path>] [--sandbox-dir <path>]\n'
     );
     process.exit(0);
   }
@@ -671,13 +870,44 @@ function main() {
   let stopped = false;
   let timer = null;
   let timeoutTimer = null;
+  let captureSession = null;
+  let sentinelCreated = false;
+  const resolvedStateDir = prev.stateDir;
+
+  if (opts.captureErrors) {
+    const targetPath = opts.captureOut
+      ? path.resolve(opts.captureOut)
+      : defaultCapturePath(resolvedStateDir, prev);
+    try {
+      const writablePath = ensureCaptureFileWritable(targetPath);
+      emitter.writeSentinel(resolvedStateDir, writablePath, { pid: process.pid });
+      sentinelCreated = true;
+      captureSession = createCaptureSession(writablePath);
+      captureSession.diffSnapshotErrors({ runs: [], batches: [], warnings: [] }, prev);
+    } catch (err) {
+      if (sentinelCreated) emitter.removeSentinel(resolvedStateDir, process.pid);
+      process.stderr.write(`Error: Unable to initialize --capture-out "${targetPath}": ${err.message}\n`);
+      process.exit(1);
+    }
+  }
 
   const cleanup = () => {
     stopped = true;
     if (timer) clearInterval(timer);
     if (timeoutTimer) clearTimeout(timeoutTimer);
+    if (sentinelCreated) {
+      emitter.removeSentinel(resolvedStateDir, process.pid);
+      sentinelCreated = false;
+    }
   };
 
+  process.on('exit', () => {
+    if (sentinelCreated) {
+      emitter.removeSentinel(resolvedStateDir, process.pid);
+      sentinelCreated = false;
+    }
+  });
+
   process.on('SIGINT', () => {
     cleanup();
     process.exit(0);
@@ -708,6 +938,9 @@ function main() {
     if (stopped) return;
     const rawNext = collectSnapshot(opts.root, collectOpts);
     const next = preserveTransientMissing(prev, rawNext);
+    if (captureSession) {
+      captureSession.diffSnapshotErrors(prev, next);
+    }
     const events = diffSnapshots(prev, next);
 
     if (opts.mode === 'until') {
@@ -741,7 +974,10 @@ module.exports = {
   LIFECYCLE_EVENTS,
   clampTimerMs,
   collectSnapshot,
+  createCaptureSession,
+  defaultCapturePath,
   diffSnapshots,
+  ensureCaptureFileWritable,
   formatTable,
   parseArgs,
   preserveTransientMissing,
diff --git a/skills/sdw-run/scripts/state_manager.cjs b/skills/sdw-run/scripts/state_manager.cjs
index ac09365e..ea328c69 100644
--- a/skills/sdw-run/scripts/state_manager.cjs
+++ b/skills/sdw-run/scripts/state_manager.cjs
@@ -3,6 +3,14 @@
 const fs = require('fs');
 const path = require('path');
 
+let emitMonitorErrorEvent = () => false;
+try {
+  const _errorEmitter = require('../../sdw-monitor/scripts/error_event_emitter.cjs');
+  if (_errorEmitter && typeof _errorEmitter.emitErrorEvent === 'function') {
+    emitMonitorErrorEvent = _errorEmitter.emitErrorEvent;
+  }
+} catch {}
+
 function normalizePath(p) {
   return p.replace(/\\/g, '/');
 }
@@ -209,11 +217,25 @@ function getResumptionStep(state) {
 function recordError(targetRoot, runId, stepNum, errorMessage) {
   const state = loadRunState(targetRoot, runId);
   const now = new Date().toISOString();
-  state.errors.push({ step: stepNum, timestamp: now, error: String(errorMessage), stepFailure: true });
+  const msg = String(errorMessage);
+  state.errors.push({ step: stepNum, timestamp: now, error: msg, stepFailure: true });
+  emitMonitorErrorEvent({
+    skill: 'sdw-run',
+    eventType: 'step_failure',
+    severity: 'error',
+    category: 'step_failure',
+    runId,
+    specSlug: state.specSlug || null,
+    branch: state.branch || null,
+    step: stepNum,
+    timestamp: now,
+    message: msg,
+    context: { source: 'recordError' }
+  }, { root: targetRoot });
   state.status = 'failed';
   if (state.steps[stepNum]) {
     state.steps[stepNum].status = 'failed';
-    state.steps[stepNum].error = String(errorMessage);
+    state.steps[stepNum].error = msg;
   }
   return saveRunState(targetRoot, state);
 }
@@ -221,8 +243,22 @@ function recordError(targetRoot, runId, stepNum, errorMessage) {
 function recordWarning(targetRoot, runId, stepNum, warningMessage) {
   const state = loadRunState(targetRoot, runId);
   const now = new Date().toISOString();
+  const msg = String(warningMessage);
   state.errors = state.errors || [];
-  state.errors.push({ step: stepNum, timestamp: now, error: String(warningMessage), warning: true });
+  state.errors.push({ step: stepNum, timestamp: now, error: msg, warning: true });
+  emitMonitorErrorEvent({
+    skill: 'sdw-run',
+    eventType: 'warning',
+    severity: 'warning',
+    category: 'warning',
+    runId,
+    specSlug: state.specSlug || null,
+    branch: state.branch || null,
+    step: stepNum,
+    timestamp: now,
+    message: msg,
+    context: { source: 'recordWarning' }
+  }, { root: targetRoot });
   return saveRunState(targetRoot, state);
 }
 
@@ -266,22 +302,44 @@ function reconcileCompletedState(state) {
   const step8 = state.steps[8];
   const step8MergeOk = Boolean(step8 && step8.output && step8.output.merge && step8.output.merge.ok === true);
   if (Array.isArray(state.errors)) {
-    state.errors = state.errors.filter((entry) => {
-      if (!entry || entry.warning) return true;
-      const stepObj = state.steps[entry.step];
-      if (!stepObj || (stepObj.status !== 'completed' && stepObj.status !== 'skipped')) return true;
-      if (entry.stepFailure) {
-        const completedAt = stepObj.completedAt || stepObj.timestamp;
-        return !(entry.timestamp && completedAt
-          && String(entry.timestamp) <= String(completedAt));
+    const rootOpt = state.projectRoot ? { root: state.projectRoot } : undefined;
+    const kept = [];
+    for (const entry of state.errors) {
+      let keep = true;
+      if (entry && !entry.warning) {
+        const stepObj = state.steps[entry.step];
+        if (stepObj && (stepObj.status === 'completed' || stepObj.status === 'skipped')) {
+          if (entry.stepFailure) {
+            const completedAt = stepObj.completedAt || stepObj.timestamp;
+            keep = !(entry.timestamp && completedAt
+              && String(entry.timestamp) <= String(completedAt));
+          } else if (superseded.has(String(entry.error))) {
+            keep = false;
+          } else if (step8MergeOk && Number(entry.step) === 8
+            && !(typeof entry.error === 'string' && entry.error.startsWith('git push failed:'))) {
+            keep = false;
+          }
+        }
       }
-      if (superseded.has(String(entry.error))) return false;
-      if (step8MergeOk && Number(entry.step) === 8
-        && !(typeof entry.error === 'string' && entry.error.startsWith('git push failed:'))) {
-        return false;
+      if (keep) {
+        kept.push(entry);
+      } else {
+        emitMonitorErrorEvent({
+          skill: 'sdw-run',
+          eventType: entry.warning ? 'warning' : 'step_failure',
+          severity: entry.warning ? 'warning' : 'error',
+          category: entry.warning ? 'warning' : 'step_failure',
+          runId: state.runId || null,
+          specSlug: state.specSlug || null,
+          branch: state.branch || null,
+          step: entry.step !== undefined ? entry.step : null,
+          timestamp: entry.timestamp || undefined,
+          message: String(entry.error || ''),
+          context: { superseded: true, source: 'reconcileCompletedState' }
+        }, rootOpt);
       }
-      return true;
-    });
+    }
+    state.errors = kept;
   }
   return true;
 }
@@ -327,7 +385,21 @@ function updateStepState(targetRoot, runId, stepNum, status, outputData, error,
 
   if (error) {
     stepObj.error = error;
-    state.errors.push({ step: stepNum, timestamp: now, error: String(error), stepFailure: true });
+    const msg = String(error);
+    state.errors.push({ step: stepNum, timestamp: now, error: msg, stepFailure: true });
+    emitMonitorErrorEvent({
+      skill: 'sdw-run',
+      eventType: 'step_failure',
+      severity: 'error',
+      category: 'step_failure',
+      runId,
+      specSlug: state.specSlug || null,
+      branch: state.branch || null,
+      step: stepNum,
+      timestamp: now,
+      message: msg,
+      context: { source: 'updateStepState' }
+    }, { root: targetRoot });
     state.status = 'failed';
   } else {
     // A step that now completes supersedes only the error pinned on it
@@ -335,15 +407,37 @@ function updateStepState(targetRoot, runId, stepNum, status, outputData, error,
     // (e.g. a failed git push after Step 8) are not superseded and stay.
     if ((status === 'completed' || status === 'skipped') && Array.isArray(state.errors)) {
       const supersededError = stepObj.error ? String(stepObj.error) : null;
-      state.errors = state.errors.filter((entry) => {
-        if (!entry || entry.warning || entry.step !== stepNum) return true;
-        if (entry.stepFailure) {
-          const completedAt = stepObj.completedAt || stepObj.timestamp;
-          return !(entry.timestamp && completedAt
-            && String(entry.timestamp) <= String(completedAt));
+      const kept = [];
+      for (const entry of state.errors) {
+        let keep = true;
+        if (entry && !entry.warning && entry.step === stepNum) {
+          if (entry.stepFailure) {
+            const completedAt = stepObj.completedAt || stepObj.timestamp;
+            keep = !(entry.timestamp && completedAt
+              && String(entry.timestamp) <= String(completedAt));
+          } else if (supersededError !== null && String(entry.error) === supersededError) {
+            keep = false;
+          }
         }
-        return supersededError === null || String(entry.error) !== supersededError;
-      });
+        if (keep) {
+          kept.push(entry);
+        } else {
+          emitMonitorErrorEvent({
+            skill: 'sdw-run',
+            eventType: entry.warning ? 'warning' : 'step_failure',
+            severity: entry.warning ? 'warning' : 'error',
+            category: entry.warning ? 'warning' : 'step_failure',
+            runId: state.runId || runId,
+            specSlug: state.specSlug || null,
+            branch: state.branch || null,
+            step: entry.step !== undefined ? entry.step : stepNum,
+            timestamp: entry.timestamp || undefined,
+            message: String(entry.error || ''),
+            context: { superseded: true, source: 'updateStepState' }
+          }, { root: targetRoot });
+        }
+      }
+      state.errors = kept;
     }
     if ((status === 'completed' || status === 'skipped') && stepObj.error) {
       delete stepObj.error;
diff --git a/skills/sdw-security-checks/scripts/sdw_security_checks.cjs b/skills/sdw-security-checks/scripts/sdw_security_checks.cjs
index 558387b3..6b51f322 100644
--- a/skills/sdw-security-checks/scripts/sdw_security_checks.cjs
+++ b/skills/sdw-security-checks/scripts/sdw_security_checks.cjs
@@ -5,6 +5,14 @@ const fs = require('fs');
 const path = require('path');
 const { spawnSync, execSync } = require('child_process');
 
+let emitMonitorErrorEvent = () => false;
+try {
+  const _errorEmitter = require('../../sdw-monitor/scripts/error_event_emitter.cjs');
+  if (_errorEmitter && typeof _errorEmitter.emitErrorEvent === 'function') {
+    emitMonitorErrorEvent = _errorEmitter.emitErrorEvent;
+  }
+} catch {}
+
 function normalizePath(p) {
   return p.replace(/\\/g, '/');
 }
@@ -300,6 +308,15 @@ function scan(options = {}) {
       message: exitCode === 0 ? 'Security leak scan passed.' : 'Security leak scan detected blocking findings.'
     };
   } catch (err) {
+    emitMonitorErrorEvent({
+      skill: 'sdw-security-checks',
+      eventType: 'skill_anomaly',
+      severity: 'error',
+      category: 'skill_anomaly',
+      commandOrTool: staged ? 'scan --staged' : 'scan',
+      exitCode: 2,
+      message: `Scanner failure: ${err.message}`,
+    }, { root });
     // Fail closed (AC9)
     return {
       exitCode: 2,
diff --git a/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs b/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
index 5df90eae..c02e1ba9 100644
--- a/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
+++ b/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
@@ -4,6 +4,14 @@ const path = require('path');
 const os = require('os');
 const { execSync, spawnSync } = require('child_process');
 
+let emitMonitorErrorEvent = () => false;
+try {
+  const _errorEmitter = require('../../sdw-monitor/scripts/error_event_emitter.cjs');
+  if (_errorEmitter && typeof _errorEmitter.emitErrorEvent === 'function') {
+    emitMonitorErrorEvent = _errorEmitter.emitErrorEvent;
+  }
+} catch {}
+
 // Import SCM provider contract from sdw-spec
 let scmContract;
 try {
@@ -3451,6 +3459,17 @@ async function runShipPr(options = {}, customExecutor = null) {
         } catch (e) {}
       }
     }
+    emitMonitorErrorEvent({
+      skill: 'sdw-ship-pr',
+      eventType: 'step_failure',
+      severity: 'error',
+      category: 'step_failure',
+      runId: options && options.runId ? options.runId : null,
+      specSlug: specSlug || null,
+      step: 8,
+      message: err && err.message ? err.message : String(err),
+      context: { source: 'shipPr', dryRun: Boolean(dryRun) }
+    }, { root: projectRoot });
 
     throw err;
   }
diff --git a/skills/sdw-spec/scripts/sdw_spec.cjs b/skills/sdw-spec/scripts/sdw_spec.cjs
index 71588663..b1b80d25 100644
--- a/skills/sdw-spec/scripts/sdw_spec.cjs
+++ b/skills/sdw-spec/scripts/sdw_spec.cjs
@@ -9,6 +9,14 @@ const { createNewSpec, createSpecRevision, importRemoteSpec, createRemoteIssue }
 const { syncIndex } = require('./spec_sync.cjs');
 const { validateFile, SPEC_STATUSES, normalizePriority, SPEC_TYPES, DEFAULT_TYPE, normalizeType } = require('./validate_spec.cjs');
 
+let emitMonitorErrorEvent = () => false;
+try {
+  const _errorEmitter = require('../../sdw-monitor/scripts/error_event_emitter.cjs');
+  if (_errorEmitter && typeof _errorEmitter.emitErrorEvent === 'function') {
+    emitMonitorErrorEvent = _errorEmitter.emitErrorEvent;
+  }
+} catch {}
+
 const SPEC_STATUS_TRANSITIONS = {
   draft: ['awaiting-approval', 'abandoned'],
   'awaiting-approval': ['ready-to-implement', 'draft', 'abandoned'],
@@ -291,6 +299,15 @@ async function cmdImport(options) {
     }
     return 0;
   } catch (err) {
+    emitMonitorErrorEvent({
+      skill: 'sdw-spec',
+      eventType: 'skill_anomaly',
+      severity: 'error',
+      category: 'skill_anomaly',
+      exitCode: 1,
+      message: err && err.message ? err.message : String(err),
+      context: { source: 'cmdImport' }
+    }, { root: options && options.root });
     if (options.json) {
       console.log(JSON.stringify({ status: 'error', error: err.message }, null, 2));
     } else {
@@ -334,6 +351,15 @@ async function cmdIssue(options) {
     }
     return 0;
   } catch (err) {
+    emitMonitorErrorEvent({
+      skill: 'sdw-spec',
+      eventType: 'skill_anomaly',
+      severity: 'error',
+      category: 'skill_anomaly',
+      exitCode: 1,
+      message: err && err.message ? err.message : String(err),
+      context: { source: 'cmdIssue' }
+    }, { root: options && options.root });
     if (options.json) {
       console.log(JSON.stringify({ status: 'error', error: err.message }, null, 2));
     } else {
@@ -361,6 +387,15 @@ function cmdSync(options) {
     }
     return 0;
   } catch (err) {
+    emitMonitorErrorEvent({
+      skill: 'sdw-spec',
+      eventType: 'skill_anomaly',
+      severity: 'error',
+      category: 'skill_anomaly',
+      exitCode: 1,
+      message: err && err.message ? err.message : String(err),
+      context: { source: 'cmdSync' }
+    }, { root: options && options.root });
     console.error(`[sdw-spec sync] Error: ${err.message}`);
     return 1;
   }
@@ -405,6 +440,15 @@ function cmdValidate(options) {
     }
     return result.ok ? 0 : 1;
   } catch (err) {
+    emitMonitorErrorEvent({
+      skill: 'sdw-spec',
+      eventType: 'skill_anomaly',
+      severity: 'error',
+      category: 'skill_anomaly',
+      exitCode: 1,
+      message: err && err.message ? err.message : String(err),
+      context: { source: 'cmdValidate' }
+    }, { root: options && options.root });
     console.error(`ERROR: ${err.message}`);
     return 1;
   }
@@ -430,6 +474,15 @@ function cmdUpdate(options) {
     }
     return 0;
   } catch (err) {
+    emitMonitorErrorEvent({
+      skill: 'sdw-spec',
+      eventType: 'skill_anomaly',
+      severity: 'error',
+      category: 'skill_anomaly',
+      exitCode: 1,
+      message: err && err.message ? err.message : String(err),
+      context: { source: 'cmdUpdate' }
+    }, { root: options && options.root });
     if (options.json) {
       console.log(JSON.stringify({ status: 'error', error: err.message }, null, 2));
     } else {
@@ -455,6 +508,15 @@ function cmdArchive(options) {
     }
     return 0;
   } catch (err) {
+    emitMonitorErrorEvent({
+      skill: 'sdw-spec',
+      eventType: 'skill_anomaly',
+      severity: 'error',
+      category: 'skill_anomaly',
+      exitCode: 1,
+      message: err && err.message ? err.message : String(err),
+      context: { source: 'cmdArchive' }
+    }, { root: options && options.root });
     if (options.json) {
       console.log(JSON.stringify({ status: 'error', error: err.message }, null, 2));
     } else {
diff --git a/tests/sdw_monitor.test.cjs b/tests/sdw_monitor.test.cjs
index 611ebbae..396b5b9a 100644
--- a/tests/sdw_monitor.test.cjs
+++ b/tests/sdw_monitor.test.cjs
@@ -176,6 +176,15 @@ test('AC3: --ndjson emits structured lifecycle transition events across state ch
   const runFile = path.join(root, '.sdw', 'state', 'run-evt.state.json');
   const batchFile = path.join(root, '.sdw', 'state', 'batch-evt.json');
 
+  const warmupFile = path.join(root, '.sdw', 'state', 'run-warmup.state.json');
+  writeJson(warmupFile, {
+    runId: 'run-warmup',
+    status: 'running',
+    step: 1,
+    updatedAt: '2026-12-23T06:00:00.000Z',
+    tasks: [],
+  });
+
   const child = spawn(
     process.execPath,
     [MONITOR_SCRIPT, '--watch', '--ndjson', '--interval', '0.05', '--root', root],
@@ -192,7 +201,7 @@ test('AC3: --ndjson emits structured lifecycle transition events across state ch
   });
 
   const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
-  const waitForEvents = async (wanted, timeoutMs = 2000) => {
+  const waitForEvents = async (wanted, timeoutMs = 5000) => {
     const deadline = Date.now() + timeoutMs;
     while (Date.now() < deadline) {
       const seen = new Set(parseNdjson(stdout).map((e) => e.event || e.type));
@@ -202,7 +211,25 @@ test('AC3: --ndjson emits structured lifecycle transition events across state ch
   };
 
   try {
-    await sleep(120);
+    // Wait until the child has completed its initial baseline poll by toggling
+    // run-warmup until step_changed is observed on stdout.
+    let warmupStep = 1;
+    const warmupDeadline = Date.now() + 8000;
+    while (Date.now() < warmupDeadline) {
+      const seenWarmup = parseNdjson(stdout).some(
+        (e) => (e.event || e.type) === 'step_changed' && e.runId === 'run-warmup'
+      );
+      if (seenWarmup) break;
+      warmupStep += 1;
+      writeJson(warmupFile, {
+        runId: 'run-warmup',
+        status: 'running',
+        step: warmupStep,
+        updatedAt: `2026-12-23T06:00:${String(warmupStep % 60).padStart(2, '0')}.000Z`,
+        tasks: [],
+      });
+      await sleep(60);
+    }
 
     // 1. run_started + batch started
     writeJson(runFile, {
@@ -324,7 +351,7 @@ test('AC4: --until <event> emits the requested event and exits 0 when observed',
 
   const child = spawn(
     process.execPath,
-    [MONITOR_SCRIPT, '--until', 'run_finished', '--interval', '0.05', '--timeout-ms', '3000', '--root', root],
+    [MONITOR_SCRIPT, '--until', 'run_finished', '--interval', '0.05', '--timeout-ms', '8000', '--root', root],
     { encoding: 'utf8' }
   );
 
@@ -341,7 +368,7 @@ test('AC4: --until <event> emits the requested event and exits 0 when observed',
     child.once('exit', (code, signal) => resolve({ code, signal }));
   });
 
-  setTimeout(() => {
+  const writeTimer = setTimeout(() => {
     writeJson(runFile, {
       runId: 'run-until',
       status: 'completed',
@@ -349,9 +376,10 @@ test('AC4: --until <event> emits the requested event and exits 0 when observed',
       updatedAt: '2026-12-23T06:05:00.000Z',
       tasks: [],
     });
-  }, 150);
+  }, 800);
 
   const { code, signal } = await exitPromise;
+  clearTimeout(writeTimer);
   assert.equal(signal, null, `expected clean exit, got signal ${signal}`);
   assert.equal(code, 0, `expected exit 0, got ${code}: ${stderr}`);
 
diff --git a/tests/sdw_monitor_capture.test.cjs b/tests/sdw_monitor_capture.test.cjs
new file mode 100644
index 00000000..1cdfe063
--- /dev/null
+++ b/tests/sdw_monitor_capture.test.cjs
@@ -0,0 +1,747 @@
+'use strict';
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const fs = require('node:fs');
+const os = require('node:os');
+const path = require('node:path');
+const { spawnSync } = require('node:child_process');
+
+const EMITTER_PATH = path.resolve(
+  __dirname,
+  '../skills/sdw-monitor/scripts/error_event_emitter.cjs',
+);
+const MONITOR_PATH = path.resolve(
+  __dirname,
+  '../skills/sdw-monitor/scripts/sdw_monitor.cjs',
+);
+const STATE_MANAGER_PATH = path.resolve(
+  __dirname,
+  '../skills/sdw-run/scripts/state_manager.cjs',
+);
+
+function makeTempStateDir() {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-monitor-capture-test-'));
+  const stateDir = path.join(root, '.sdw', 'state');
+  fs.mkdirSync(stateDir, { recursive: true });
+  return { root, stateDir };
+}
+
+function listFilesRecursive(dir) {
+  const results = [];
+  if (!fs.existsSync(dir)) return results;
+  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
+    const full = path.join(dir, entry.name);
+    if (entry.isDirectory()) {
+      results.push(...listFilesRecursive(full));
+    } else {
+      results.push(path.relative(dir, full));
+    }
+  }
+  return results.sort();
+}
+
+function findDeadPid() {
+  const candidate = 999999;
+  try {
+    process.kill(candidate, 0);
+    return 2147483647;
+  } catch (err) {
+    if (err && err.code === 'ESRCH') return candidate;
+    return 2147483647;
+  }
+}
+
+function withEnv(vars, fn) {
+  const previous = {};
+  for (const [key, value] of Object.entries(vars)) {
+    previous[key] = Object.prototype.hasOwnProperty.call(process.env, key)
+      ? process.env[key]
+      : undefined;
+    if (value === undefined) {
+      delete process.env[key];
+    } else {
+      process.env[key] = value;
+    }
+  }
+  try {
+    return fn();
+  } finally {
+    for (const [key, value] of Object.entries(previous)) {
+      if (value === undefined) {
+        delete process.env[key];
+      } else {
+        process.env[key] = value;
+      }
+    }
+  }
+}
+
+test('AC1: inactive emission is a fail-open no-op that writes zero files', (t) => {
+  const { root, stateDir } = makeTempStateDir();
+  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
+
+  const emitter = require(EMITTER_PATH);
+  assert.equal(typeof emitter.emitErrorEvent, 'function');
+  assert.equal(typeof emitter.resolveEventsFile, 'function');
+
+  withEnv({ SDW_MONITOR_EVENTS_FILE: undefined }, () => {
+    const resolved = emitter.resolveEventsFile({ stateDir });
+    assert.equal(resolved, null);
+
+    const emitted = emitter.emitErrorEvent(
+      {
+        skill: 'sdw-run',
+        eventType: 'step_failure',
+        severity: 'error',
+        category: 'step_failure',
+        message: 'simulated failure while inactive',
+      },
+      { stateDir },
+    );
+    assert.equal(emitted, false);
+  });
+
+  assert.deepEqual(listFilesRecursive(stateDir), []);
+});
+
+test('AC2: SDW_MONITOR_EVENTS_FILE takes precedence over live-PID sentinel', (t) => {
+  const { root, stateDir } = makeTempStateDir();
+  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
+
+  const envEventsFile = path.join(stateDir, 'monitor-events', 'env-target.ndjson');
+  const sentinelEventsFile = path.join(stateDir, 'monitor-events', 'sentinel-target.ndjson');
+  const sentinelPath = path.join(stateDir, 'monitor-capture.active.json');
+
+  fs.writeFileSync(
+    sentinelPath,
+    JSON.stringify({
+      pid: process.pid,
+      eventsFile: sentinelEventsFile,
+      startedAt: '2026-12-23T00:00:00.000Z',
+    }),
+    'utf8',
+  );
+
+  const emitter = require(EMITTER_PATH);
+
+  withEnv({ SDW_MONITOR_EVENTS_FILE: envEventsFile }, () => {
+    const resolved = emitter.resolveEventsFile({ stateDir });
+    assert.equal(resolved, envEventsFile);
+
+    const emitted = emitter.emitErrorEvent(
+      {
+        skill: 'sdw-run',
+        eventType: 'step_failure',
+        severity: 'error',
+        category: 'step_failure',
+        message: 'routed to env file',
+        runId: 'run-ac2',
+      },
+      { stateDir },
+    );
+    assert.equal(emitted, true);
+  });
+
+  assert.equal(fs.existsSync(envEventsFile), true);
+  assert.equal(fs.existsSync(sentinelEventsFile), false);
+
+  const lines = fs
+    .readFileSync(envEventsFile, 'utf8')
+    .split('\n')
+    .filter(Boolean);
+  assert.equal(lines.length, 1);
+
+  const record = JSON.parse(lines[0]);
+  assert.equal(record.skill, 'sdw-run');
+  assert.equal(record.category, 'step_failure');
+  assert.equal(record.message, 'routed to env file');
+  assert.equal(record.runId, 'run-ac2');
+});
+
+test('AC3: dead-PID sentinel is ignored and emits zero writes', (t) => {
+  const { root, stateDir } = makeTempStateDir();
+  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
+
+  const deadPid = findDeadPid();
+  const sentinelEventsFile = path.join(stateDir, 'monitor-events', 'dead-pid.ndjson');
+  const sentinelPath = path.join(stateDir, 'monitor-capture.active.json');
+
+  fs.writeFileSync(
+    sentinelPath,
+    JSON.stringify({
+      pid: deadPid,
+      eventsFile: sentinelEventsFile,
+      startedAt: '2026-12-23T00:00:00.000Z',
+    }),
+    'utf8',
+  );
+
+  const emitter = require(EMITTER_PATH);
+
+  withEnv({ SDW_MONITOR_EVENTS_FILE: undefined }, () => {
+    const resolved = emitter.resolveEventsFile({ stateDir });
+    assert.equal(resolved, null);
+
+    const emitted = emitter.emitErrorEvent(
+      {
+        skill: 'sdw-batch',
+        eventType: 'warning',
+        severity: 'warning',
+        category: 'warning',
+        message: 'must not write to dead-pid sentinel',
+      },
+      { stateDir },
+    );
+    assert.equal(emitted, false);
+  });
+
+  assert.equal(fs.existsSync(sentinelEventsFile), false);
+  assert.deepEqual(listFilesRecursive(stateDir), ['monitor-capture.active.json']);
+});
+
+test('AC3: invalid JSON sentinel is ignored and emits zero writes', (t) => {
+  const { root, stateDir } = makeTempStateDir();
+  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
+
+  const sentinelPath = path.join(stateDir, 'monitor-capture.active.json');
+  fs.writeFileSync(sentinelPath, '{not valid json', 'utf8');
+
+  const emitter = require(EMITTER_PATH);
+
+  withEnv({ SDW_MONITOR_EVENTS_FILE: undefined }, () => {
+    const resolved = emitter.resolveEventsFile({ stateDir });
+    assert.equal(resolved, null);
+
+    const emitted = emitter.emitErrorEvent(
+      {
+        skill: 'sdw-spec',
+        eventType: 'skill_anomaly',
+        severity: 'error',
+        category: 'skill_anomaly',
+        message: 'must not write for corrupt sentinel',
+      },
+      { stateDir },
+    );
+    assert.equal(emitted, false);
+  });
+
+  assert.deepEqual(listFilesRecursive(stateDir), ['monitor-capture.active.json']);
+});
+
+test('AC4: --once --capture-errors exits 1 before creating sentinel or output file', (t) => {
+  const { root, stateDir } = makeTempStateDir();
+  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
+
+  const captureOut = path.join(stateDir, 'monitor-events', 'once-rejected.ndjson');
+  const result = spawnSync(
+    process.execPath,
+    [
+      MONITOR_PATH,
+      '--once',
+      '--capture-errors',
+      '--state-dir',
+      stateDir,
+      '--capture-out',
+      captureOut,
+    ],
+    { encoding: 'utf8' },
+  );
+
+  assert.equal(result.status, 1);
+  assert.match(result.stderr, /--capture-errors.*--once/i);
+  assert.match(result.stderr, /--watch|--until/i);
+  assert.equal(fs.existsSync(captureOut), false);
+  assert.equal(fs.existsSync(path.join(stateDir, 'monitor-capture.active.json')), false);
+});
+
+test('AC5: capture session appends deduplicated, secret-redacted state/batch/state_unreadable events without mutating state', (t) => {
+  const { root, stateDir } = makeTempStateDir();
+  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
+
+  const stateFile = path.join(stateDir, 'run-ac5.state.json');
+  const batchFile = path.join(stateDir, 'batch-ac5.json');
+  const corruptFile = path.join(stateDir, 'run-corrupt.state.json');
+  const rawState = JSON.stringify({
+    runId: 'run-ac5',
+    specSlug: '00205-test',
+    status: 'failed',
+    step: 4,
+    errors: [
+      {
+        step: 4,
+        timestamp: '2026-12-23T00:00:01.000Z',
+        error: 'push failed with GITHUB_TOKEN=ghp_1234567890abcdef and Bearer secret-tok',
+        stepFailure: true,
+      },
+    ],
+  });
+  const rawBatch = JSON.stringify({
+    batchId: 'batch-ac5',
+    status: 'completed_with_errors',
+    items: [
+      {
+        spec: '00205-test',
+        status: 'failed',
+        runId: 'run-ac5',
+        error: 'batch item error attempt 1',
+      },
+    ],
+  });
+  fs.writeFileSync(stateFile, rawState, 'utf8');
+  fs.writeFileSync(batchFile, rawBatch, 'utf8');
+  fs.writeFileSync(corruptFile, '{bad json', 'utf8');
+
+  const captureOut = path.join(stateDir, 'monitor-events', 'ac5.ndjson');
+  const monitor = require(MONITOR_PATH);
+  const writablePath = monitor.ensureCaptureFileWritable(captureOut);
+  const session = monitor.createCaptureSession(writablePath);
+
+  const emptyPrev = { runs: [], batches: [], warnings: [] };
+  const snap1 = monitor.collectSnapshot(root, {
+    stateDir,
+    skipGit: true,
+    skipProcesses: true,
+  });
+
+  // First diff appends run error, batch error, and state_unreadable.
+  session.diffSnapshotErrors(emptyPrev, snap1);
+  // Exact replay of same snapshot must be deduplicated.
+  session.diffSnapshotErrors(emptyPrev, snap1);
+
+  // Distinct retry attempt must be preserved as a separate record.
+  const snap2 = {
+    ...snap1,
+    timestamp: '2026-12-23T00:00:05.000Z',
+    runs: snap1.runs.map((r) => ({
+      ...r,
+      errors: [
+        ...r.errors,
+        {
+          step: 4,
+          timestamp: '2026-12-23T00:00:05.000Z',
+          error: 'retry attempt 2 distinct failure',
+          stepFailure: true,
+        },
+      ],
+    })),
+  };
+  session.diffSnapshotErrors(snap1, snap2);
+
+  const records = fs
+    .readFileSync(writablePath, 'utf8')
+    .split('\n')
+    .filter(Boolean)
+    .map((line) => JSON.parse(line));
+
+  assert.equal(records.length, 4);
+
+  const runErr = records.find((r) => r.skill === 'sdw-run' && r.runId === 'run-ac5' && /push failed/.test(r.message));
+  assert.ok(runErr, 'expected redacted run error event');
+  assert.equal(runErr.message.includes('ghp_1234567890abcdef'), false);
+  assert.equal(runErr.message.includes('secret-tok'), false);
+
+  const batchErr = records.find((r) => r.skill === 'sdw-batch' && r.batchId === 'batch-ac5');
+  assert.ok(batchErr, 'expected batch error event');
+  assert.equal(batchErr.message, 'batch item error attempt 1');
+
+  const corruptErr = records.find((r) => r.category === 'state_unreadable');
+  assert.ok(corruptErr, 'expected state_unreadable event');
+  assert.match(corruptErr.message, /Failed to parse run-corrupt\.state\.json/);
+
+  const retryErr = records.find((r) => r.message === 'retry attempt 2 distinct failure');
+  assert.ok(retryErr, 'expected distinct retry attempt event');
+
+  // Verify run/batch/corrupt state files were not mutated.
+  assert.equal(fs.readFileSync(stateFile, 'utf8'), rawState);
+  assert.equal(fs.readFileSync(batchFile, 'utf8'), rawBatch);
+  assert.equal(fs.readFileSync(corruptFile, 'utf8'), '{bad json');
+});
+
+test('AC6: state_manager emits superseded step_failure events before pruning in updateStepState', (t) => {
+  const { root, stateDir } = makeTempStateDir();
+  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
+
+  const eventsFile = path.join(stateDir, 'monitor-events', 'ac6-update.ndjson');
+  const stateManager = require(STATE_MANAGER_PATH);
+
+  withEnv({ SDW_MONITOR_EVENTS_FILE: eventsFile }, () => {
+    const created = stateManager.createRunState({ root, slug: '00205-test', specPath: '.sdw/specs/00205-test.md' });
+    const runId = created.runId;
+    stateManager.recordError(root, runId, 3, 'transient step 3 failure');
+    const updated = stateManager.updateStepState(root, runId, 3, 'completed');
+
+    // Superseded error must be pruned from state.errors.
+    assert.equal(
+      updated.errors.some((e) => e.error === 'transient step 3 failure'),
+      false,
+    );
+  });
+
+  assert.equal(fs.existsSync(eventsFile), true);
+  const records = fs
+    .readFileSync(eventsFile, 'utf8')
+    .split('\n')
+    .filter(Boolean)
+    .map((line) => JSON.parse(line));
+
+  const superseded = records.find(
+    (r) => r.category === 'step_failure' && r.message === 'transient step 3 failure',
+  );
+  assert.ok(superseded, 'expected superseded step_failure event to be emitted before pruning');
+  assert.equal(superseded.step, 3);
+});
+
+test('AC6: state_manager emits superseded step_failure events before pruning in reconcileCompletedState', (t) => {
+  const { root, stateDir } = makeTempStateDir();
+  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
+
+  const eventsFile = path.join(stateDir, 'monitor-events', 'ac6-reconcile.ndjson');
+  const stateManager = require(STATE_MANAGER_PATH);
+
+  const steps = {};
+  for (let s = 1; s <= 8; s++) {
+    steps[s] = {
+      name: `step_${s}`,
+      status: 'completed',
+      startedAt: '2026-12-23T00:00:00.000Z',
+      completedAt: '2026-12-23T00:01:00.000Z',
+      output: null,
+      artifact: null,
+    };
+  }
+  const state = {
+    runId: 'run-ac6-reconcile',
+    specSlug: '00205-test',
+    totalSteps: 8,
+    status: 'failed',
+    steps,
+    errors: [
+      {
+        step: 5,
+        timestamp: '2026-12-23T00:00:30.000Z',
+        error: 'superseded step 5 failure',
+        stepFailure: true,
+      },
+    ],
+  };
+
+  withEnv({ SDW_MONITOR_EVENTS_FILE: eventsFile }, () => {
+    const reconciled = stateManager.reconcileCompletedState(state);
+    assert.equal(reconciled, true);
+    assert.equal(state.status, 'completed');
+    assert.equal(state.errors.length, 0);
+  });
+
+  assert.equal(fs.existsSync(eventsFile), true);
+  const records = fs
+    .readFileSync(eventsFile, 'utf8')
+    .split('\n')
+    .filter(Boolean)
+    .map((line) => JSON.parse(line));
+
+  const superseded = records.find(
+    (r) => r.category === 'step_failure' && r.message === 'superseded step 5 failure',
+  );
+  assert.ok(superseded, 'expected superseded step_failure event from reconcileCompletedState');
+  assert.equal(superseded.step, 5);
+});
+
+test('AC7: emitErrorEvent redacts secrets, tokens, API keys, passwords, and private keys before writing to disk', (t) => {
+  const { root, stateDir } = makeTempStateDir();
+  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
+
+  const eventsFile = path.join(stateDir, 'monitor-events', 'ac7-redact.ndjson');
+  const emitter = require(EMITTER_PATH);
+  const rawPrivateKey = ['-----BEGIN RSA', 'PRIVATE KEY-----\nMIIEowIBAAKCAQEAtest\n-----END RSA', 'PRIVATE KEY-----'].join(' ');
+
+  withEnv({ SDW_MONITOR_EVENTS_FILE: eventsFile }, () => {
+    const emitted = emitter.emitErrorEvent(
+      {
+        skill: 'sdw-run',
+        eventType: 'tool_call_error',
+        severity: 'error',
+        category: 'tool_call_error',
+        message: 'GITHUB_TOKEN=ghp_SecretToken123456 Bearer eyJhbGciOiJIUzI1NiJ9.payload API_KEY=sk-test123456789 password=hunter2',
+        context: {
+          privateKey: rawPrivateKey,
+          authHeader: 'Authorization: Basic dXNlcjpwYXNz',
+        },
+      },
+      { stateDir },
+    );
+    assert.equal(emitted, true);
+  });
+
+  const rawText = fs.readFileSync(eventsFile, 'utf8');
+  assert.equal(rawText.includes('ghp_SecretToken123456'), false);
+  assert.equal(rawText.includes('eyJhbGciOiJIUzI1NiJ9.payload'), false);
+  assert.equal(rawText.includes('sk-test123456789'), false);
+  assert.equal(rawText.includes('hunter2'), false);
+  assert.equal(rawText.includes('MIIEowIBAAKCAQEAtest'), false);
+  assert.equal(rawText.includes('dXNlcjpwYXNz'), false);
+
+  const record = JSON.parse(rawText.trim());
+  assert.equal(record.skill, 'sdw-run');
+  assert.equal(record.category, 'tool_call_error');
+});
+
+test('AC7: fallback redactor scrubs secrets when sdw-memory is unavailable', (t) => {
+  const { root, stateDir } = makeTempStateDir();
+  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
+
+  const eventsFile = path.join(stateDir, 'monitor-events', 'ac7-fallback.ndjson');
+  const emitter = require(EMITTER_PATH);
+  const rawPrivateKey = ['-----BEGIN', 'PRIVATE KEY-----\nMIIEvQIBADANBgkqhkiG9w0B\n-----END', 'PRIVATE KEY-----'].join(' ');
+
+  withEnv({ SDW_MONITOR_EVENTS_FILE: eventsFile }, () => {
+    const emitted = emitter.emitErrorEvent(
+      {
+        skill: 'sdw-ship-pr',
+        eventType: 'step_failure',
+        severity: 'error',
+        category: 'step_failure',
+        message: 'GITHUB_TOKEN=ghp_FallbackTok98765 Bearer fallback-bearer-tok API_KEY=sk-fallback9999 password=s3cr3tPass',
+        context: {
+          privateKey: rawPrivateKey,
+        },
+      },
+      { stateDir, forceFallback: true },
+    );
+    assert.equal(emitted, true);
+  });
+
+  const rawText = fs.readFileSync(eventsFile, 'utf8');
+  assert.equal(rawText.includes('ghp_FallbackTok98765'), false);
+  assert.equal(rawText.includes('fallback-bearer-tok'), false);
+  assert.equal(rawText.includes('sk-fallback9999'), false);
+  assert.equal(rawText.includes('s3cr3tPass'), false);
+  assert.equal(rawText.includes('MIIEvQIBADANBgkqhkiG9w0B'), false);
+  assert.match(rawText, /\[redacted\]/);
+});
+
+test('AC5: emitErrorEvent deduplicates exact eventId and fingerprint replays while preserving distinct retries', (t) => {
+  const { root, stateDir } = makeTempStateDir();
+  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
+
+  const eventsFile = path.join(stateDir, 'monitor-events', 'ac5-emitter-dedup.ndjson');
+  const emitter = require(EMITTER_PATH);
+
+  const baseEvent = {
+    skill: 'sdw-run',
+    eventType: 'step_failure',
+    severity: 'error',
+    category: 'step_failure',
+    runId: 'run-ac5-dedup',
+    step: 4,
+    message: 'gate failed attempt',
+    timestamp: '2026-12-23T01:00:00.000Z',
+  };
+
+  withEnv({ SDW_MONITOR_EVENTS_FILE: eventsFile }, () => {
+    // 1. Fingerprint dedup when eventId is omitted.
+    assert.equal(emitter.emitErrorEvent(baseEvent, { stateDir }), true);
+    assert.equal(emitter.emitErrorEvent(baseEvent, { stateDir }), false);
+
+    // 2. Distinct retry with a new timestamp still appends.
+    assert.equal(
+      emitter.emitErrorEvent({ ...baseEvent, timestamp: '2026-12-23T01:00:05.000Z' }, { stateDir }),
+      true,
+    );
+
+    // 3. Explicit eventId replay deduplicates even if timestamp changes.
+    assert.equal(
+      emitter.emitErrorEvent({ ...baseEvent, eventId: 'evt-explicit-1' }, { stateDir }),
+      true,
+    );
+    assert.equal(
+      emitter.emitErrorEvent({ ...baseEvent, eventId: 'evt-explicit-1', timestamp: '2026-12-23T01:00:10.000Z' }, { stateDir }),
+      false,
+    );
+
+    // 4. Distinct retry with a new explicit eventId still appends even at the same timestamp.
+    assert.equal(
+      emitter.emitErrorEvent({ ...baseEvent, eventId: 'evt-explicit-2' }, { stateDir }),
+      true,
+    );
+  });
+
+  const records = fs
+    .readFileSync(eventsFile, 'utf8')
+    .split('\n')
+    .filter(Boolean)
+    .map((line) => JSON.parse(line));
+
+  assert.equal(records.length, 4);
+  assert.deepEqual(
+    records.map((r) => r.eventId).filter((id) => id.startsWith('evt-explicit-')),
+    ['evt-explicit-1', 'evt-explicit-2'],
+  );
+});
+
+test('AC5: cross-source deduplication prevents duplicate lines between emitErrorEvent and createCaptureSession', (t) => {
+  const { root, stateDir } = makeTempStateDir();
+  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
+
+  const eventsFile = path.join(stateDir, 'monitor-events', 'ac5-cross-source.ndjson');
+  const emitter = require(EMITTER_PATH);
+  const monitor = require(MONITOR_PATH);
+
+  const sharedTs = '2026-12-23T02:00:00.000Z';
+  const stateFile = path.join(stateDir, 'run-cross.state.json');
+  fs.writeFileSync(
+    stateFile,
+    JSON.stringify({
+      runId: 'run-cross',
+      specSlug: '00205-test',
+      status: 'failed',
+      step: 4,
+      errors: [
+        {
+          step: 4,
+          timestamp: sharedTs,
+          error: 'emitted first by skill',
+          stepFailure: true,
+        },
+        {
+          step: 4,
+          timestamp: '2026-12-23T02:00:05.000Z',
+          error: 'observed first by monitor',
+          stepFailure: true,
+        },
+      ],
+    }),
+    'utf8',
+  );
+
+  const writablePath = monitor.ensureCaptureFileWritable(eventsFile);
+
+  withEnv({ SDW_MONITOR_EVENTS_FILE: writablePath }, () => {
+    // Direction A: skill emits first, then capture session seeds from file and diffs state.
+    const emittedFirst = emitter.emitErrorEvent({
+      skill: 'sdw-run',
+      eventType: 'step_failure',
+      severity: 'error',
+      category: 'step_failure',
+      runId: 'run-cross',
+      specSlug: '00205-test',
+      step: 4,
+      timestamp: sharedTs,
+      message: 'emitted first by skill',
+    }, { stateDir });
+    assert.equal(emittedFirst, true);
+
+    const session = monitor.createCaptureSession(writablePath);
+    const snap = monitor.collectSnapshot(root, {
+      stateDir,
+      skipGit: true,
+      skipProcesses: true,
+    });
+    session.diffSnapshotErrors({ runs: [], batches: [], warnings: [] }, snap);
+
+    // Direction B: monitor wrote "observed first by monitor"; skill replays matching event and is skipped.
+    const replayedBySkill = emitter.emitErrorEvent({
+      skill: 'sdw-run',
+      eventType: 'step_failure',
+      severity: 'error',
+      category: 'step_failure',
+      runId: 'run-cross',
+      specSlug: '00205-test',
+      step: 4,
+      timestamp: '2026-12-23T02:00:05.000Z',
+      message: 'observed first by monitor',
+    }, { stateDir });
+    assert.equal(replayedBySkill, false);
+
+    // Direction C: skill emits a new event AFTER session creation; monitor must sync before appending.
+    const laterTs = '2026-12-23T02:00:10.000Z';
+    const emittedLater = emitter.emitErrorEvent({
+      skill: 'sdw-run',
+      eventType: 'step_failure',
+      severity: 'error',
+      category: 'step_failure',
+      runId: 'run-cross',
+      specSlug: '00205-test',
+      step: 4,
+      timestamp: laterTs,
+      message: 'emitted after session start',
+    }, { stateDir });
+    assert.equal(emittedLater, true);
+
+    const snap2 = {
+      ...snap,
+      timestamp: laterTs,
+      runs: snap.runs.map((r) => ({
+        ...r,
+        errors: [
+          ...r.errors,
+          {
+            step: 4,
+            timestamp: laterTs,
+            error: 'emitted after session start',
+            stepFailure: true,
+          },
+        ],
+      })),
+    };
+    session.diffSnapshotErrors(snap, snap2);
+  });
+
+  const records = fs
+    .readFileSync(writablePath, 'utf8')
+    .split('\n')
+    .filter(Boolean)
+    .map((line) => JSON.parse(line));
+
+  assert.equal(records.length, 3);
+  assert.deepEqual(
+    records.map((r) => r.message).sort(),
+    [
+      'emitted after session start',
+      'emitted first by skill',
+      'observed first by monitor',
+    ],
+  );
+});
+
+test('AC8: unwritable --capture-out exits 1 from sdw-monitor --capture-errors while emitter stays fail-open', (t) => {
+  const { root, stateDir } = makeTempStateDir();
+  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
+
+  // Point --capture-out at an existing directory so appending/opening as a file fails deterministically even as root.
+  const unwritableCaptureOut = path.join(stateDir, 'not-a-file-dir');
+  fs.mkdirSync(unwritableCaptureOut, { recursive: true });
+
+  const result = spawnSync(
+    process.execPath,
+    [
+      MONITOR_PATH,
+      '--watch',
+      '--capture-errors',
+      '--state-dir',
+      stateDir,
+      '--capture-out',
+      unwritableCaptureOut,
+    ],
+    { encoding: 'utf8' },
+  );
+
+  assert.equal(result.status, 1);
+  assert.equal(fs.existsSync(path.join(stateDir, 'monitor-capture.active.json')), false);
+
+  // Skill emitter must remain fail-open and return false without throwing.
+  const emitter = require(EMITTER_PATH);
+  withEnv({ SDW_MONITOR_EVENTS_FILE: unwritableCaptureOut }, () => {
+    const emitted = emitter.emitErrorEvent(
+      {
+        skill: 'sdw-run',
+        eventType: 'step_failure',
+        severity: 'error',
+        category: 'step_failure',
+        message: 'must not throw on unwritable target',
+      },
+      { stateDir },
+    );
+    assert.equal(emitted, false);
+  });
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

## Step 4 Test Gate (reuse unavailable)
- Gate reuse unavailable: fingerprint-mismatch.
- The Step 4 test gate cannot be reused for this tree (fingerprint-mismatch). Run the required tests yourself; do not treat any prior gate result as a pass for this tree.
