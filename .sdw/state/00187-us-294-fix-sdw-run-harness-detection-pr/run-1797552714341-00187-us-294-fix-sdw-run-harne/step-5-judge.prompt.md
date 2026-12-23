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

# Conformance judge — 00187-us-294-fix-sdw-run-harness-detection-pr

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (4)
- AC1: When the environment carries OpenCode session markers and the homedir also carries another harness install marker, the system shall detect `opencode` as the active harness.
- AC2: When `harness.adapter` is `auto` in an OpenCode session, the system shall dispatch subagents with harness `opencode` in the envelope identity and command.
- AC3: When no session or install markers match, the system shall keep the existing `generic` fallback unchanged.
- AC4: When `harness.adapter` names an explicit adapter, the system shall keep honoring that configuration over detection exactly as today.

## Code diff (3 file(s), 12119 byte(s))

### Touched files
- .sdw/config.json
- skills/sdw-run/scripts/harness_adapters.cjs
- tests/sdw_harness_adapters.test.cjs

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
diff --git a/skills/sdw-run/scripts/harness_adapters.cjs b/skills/sdw-run/scripts/harness_adapters.cjs
index a9a5322..6b7f451 100644
--- a/skills/sdw-run/scripts/harness_adapters.cjs
+++ b/skills/sdw-run/scripts/harness_adapters.cjs
@@ -59,14 +59,23 @@ function fsExists(targetPath) {
   }
 }
 
-// Collects every adapter whose markers match, in registry (precedence)
-// order. Detection is a pure function of the passed env and homedir.
+// A session identifier (OPENCODE_SESSION_ID, AGY_SESSION_ID, ...) is direct
+// evidence of the harness running this session. Ambient env markers and
+// filesystem markers only show that a harness is installed.
+function isSessionEvidence(marker) {
+  return /^[A-Z][A-Z0-9_]*SESSION_ID$/.test(marker);
+}
+
+// Collects every adapter whose markers match, ordered by evidence strength:
+// session identifiers first, then the remaining markers in registry
+// (precedence) order. Detection is a pure function of the passed env/homedir.
 function collectHarnessMatches(env, options = {}) {
   if (!env || typeof env !== 'object') {
     return [];
   }
   const homedir = options.homedir || (env === process.env ? os.homedir() : (env.HOME || env.USERPROFILE));
-  const matches = [];
+  const sessionMatches = [];
+  const otherMatches = [];
   for (const entry of ADAPTER_REGISTRY) {
     if (entry.id === 'generic') continue;
     const markers = [];
@@ -107,10 +116,11 @@ function collectHarnessMatches(env, options = {}) {
       markers.push('$XDG_CONFIG_HOME/muse');
     }
     if (markers.length > 0) {
-      matches.push({ adapter: entry.id, markers });
+      const match = { adapter: entry.id, markers };
+      (markers.some(isSessionEvidence) ? sessionMatches : otherMatches).push(match);
     }
   }
-  return matches;
+  return sessionMatches.concat(otherMatches);
 }
 
 // Every marker detection inspects, derived from the registry prefixes plus
diff --git a/tests/sdw_harness_adapters.test.cjs b/tests/sdw_harness_adapters.test.cjs
index f26b403..d7070dc 100644
--- a/tests/sdw_harness_adapters.test.cjs
+++ b/tests/sdw_harness_adapters.test.cjs
@@ -1537,3 +1537,200 @@ test('00133 AC7: npm test runs every tests/*.test.cjs file, including this adapt
   assert.doesNotMatch(source, /\btest\.skip\s*\(/, 'The adapter suite must not skip a test');
   assert.doesNotMatch(source, /\bskip\s*:\s*true\b/, 'The adapter suite must not skip a test via options');
 });
+
+// Spec 00187: the harness actually running the session must outrank a
+// persistent install marker, and every subagent dispatch must inherit it.
+// All fixtures below are injected env/homedir objects. No host marker
+// (~/.dsh/profiles, ~/.config/muse, OPENCODE_SESSION_ID from the real shell)
+// is ever read, so detection stays a pure function of the fixture.
+const PROMPT_FILE_00187 = '.sdw/state/00187/task-task-1-test.prompt.md';
+
+function taskContext00187(overrides = {}) {
+  return {
+    taskId: 'task-1-test',
+    title: 'Harness detection test task',
+    role: 'test_author',
+    promptFile: PROMPT_FILE_00187,
+    ...overrides
+  };
+}
+
+// A homedir carrying only the persistent dsh install marker ~/.dsh/profiles.
+function homeWithDshMarker(prefix) {
+  const home = isolatedHome(prefix);
+  fs.mkdirSync(path.join(home, '.dsh', 'profiles'), { recursive: true });
+  return home;
+}
+
+// OPENCODE_SESSION_ID is the session-scoped marker named by spec 00187.
+// neutralEnv points HOME/XDG_CONFIG_HOME at the injected fixture so no host
+// filesystem marker can leak into the case.
+function opencodeSessionEnv(home) {
+  return { ...neutralEnv(home), OPENCODE_SESSION_ID: 'session-00187' };
+}
+
+function dispatch00187(adapterName, env, taskContext = taskContext00187()) {
+  const warnings = [];
+  const originalWarn = console.warn;
+  console.warn = (...args) => warnings.push(args.join(' '));
+  try {
+    const envelope = harnessAdapters.formatDispatch(adapterName, taskContext, { env });
+    return { envelope, warnings };
+  } finally {
+    console.warn = originalWarn;
+  }
+}
+
+test('00187 AC1: an OpenCode session marker outranks a dsh install marker in the homedir', () => {
+  assert.ok(harnessAdapters, 'harness_adapters module must be available');
+  const home = homeWithDshMarker('sdw-00187-ac1-dsh-home-');
+  const env = opencodeSessionEnv(home);
+
+  assert.equal(harnessAdapters.detectHarness(env), 'opencode',
+    'OPENCODE_SESSION_ID session evidence must beat the ~/.dsh/profiles install marker');
+
+  const diagnostics = harnessAdapters.diagnoseHarness(env);
+  assert.equal(diagnostics.adapter, 'opencode',
+    `Diagnostics must resolve the session harness: ${JSON.stringify(diagnostics)}`);
+  assert.ok(/OPENCODE/.test(diagnostics.marker),
+    `The winning marker must come from OpenCode session evidence, not an install marker: ${JSON.stringify(diagnostics)}`);
+});
+
+test('00187 AC1: an OpenCode session marker outranks both dsh and stale muse install markers', () => {
+  assert.ok(harnessAdapters, 'harness_adapters module must be available');
+  const home = homeWithDshMarker('sdw-00187-ac1-multi-home-');
+  fs.mkdirSync(path.join(home, '.config', 'muse'), { recursive: true });
+  const env = opencodeSessionEnv(home);
+
+  assert.equal(harnessAdapters.detectHarness(env), 'opencode',
+    'Session evidence must beat every filesystem install marker, including a stale ~/.config/muse');
+});
+
+test('00187 AC1: a lone dsh install marker with no session evidence still detects dsh', () => {
+  assert.ok(harnessAdapters, 'harness_adapters module must be available');
+  const home = homeWithDshMarker('sdw-00187-ac1-dsh-only-home-');
+
+  assert.equal(harnessAdapters.detectHarness(neutralEnv(home)), 'dsh',
+    'With no session marker present, ~/.dsh/profiles must keep detecting dsh exactly as today');
+});
+
+test('00187 AC1: OpenCode env detection does not invent a new session-marker requirement', () => {
+  assert.ok(harnessAdapters, 'harness_adapters module must be available');
+  const bareHome = isolatedHome('sdw-00187-ac1-apikey-home-');
+  const env = { ...neutralEnv(bareHome), OPENCODE_API_KEY: 'key-only' };
+
+  assert.equal(harnessAdapters.detectHarness(env), 'opencode',
+    'OPENCODE_API_KEY alone must still follow the documented opencode env-marker set');
+});
+
+test('00187 AC2: auto dispatch in an OpenCode session emits opencode identity and opencode run command', () => {
+  assert.ok(harnessAdapters, 'harness_adapters module must be available');
+  const home = homeWithDshMarker('sdw-00187-ac2-home-');
+  const env = opencodeSessionEnv(home);
+
+  const { envelope } = dispatch00187('auto', env);
+  assert.equal(envelope.harness, 'opencode',
+    `The dispatch identity must name the running harness: ${JSON.stringify(envelope)}`);
+  assert.equal(envelope.mode, 'cli', 'opencode dispatches through its CLI emitter');
+  assert.ok(envelope.command.startsWith('opencode run'),
+    `Auto dispatch must emit an opencode run command: ${envelope.command}`);
+  assert.ok(!envelope.command.startsWith('dsh headless'),
+    `Auto dispatch must not launch the installed-but-not-running dsh CLI: ${envelope.command}`);
+});
+
+test('00187 AC2: sdw-run auto dispatch (consumer) inherits the OpenCode session harness', () => {
+  const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
+  assert.equal(typeof sdwRun.dispatchNextTask, 'function');
+
+  const ws = setupWorkspace({ harness: { adapter: 'auto' } });
+  const state = {
+    runId: 'run-00187-inherit',
+    specSlug: 'test-spec',
+    specPath: path.join(ws.tmpDir, '.sdw', 'specs', '00001-test.md'),
+    steps: { 4: { status: 'pending', tasks: {} } }
+  };
+  const dagPlan = {
+    tasks: [{
+      id: 'task-1-test',
+      role: 'test_author',
+      title: 'Inherit harness test',
+      coveredAcs: ['AC2'],
+      dependencies: []
+    }]
+  };
+  const home = homeWithDshMarker('sdw-00187-ac2-dispatch-home-');
+
+  const result = sdwRun.dispatchNextTask({
+    targetRoot: ws.tmpDir,
+    state,
+    dagPlan,
+    specAcs: [{ id: 'AC2', text: 'Subagents inherit the session harness' }],
+    specSlug: 'test-spec',
+    specPath: state.specPath,
+    options: { env: opencodeSessionEnv(home) }
+  });
+
+  assert.ok(result.ok, 'Dispatch must succeed');
+  assert.equal(result.envelope.harness.harness, 'opencode',
+    `sdw-run auto dispatch must inherit the OpenCode session harness: ${JSON.stringify(result.envelope.harness)}`);
+});
+
+test('00187 AC1/AC2: a re-dispatch after abandonment inherits the same detected harness', () => {
+  assert.ok(harnessAdapters, 'harness_adapters module must be available');
+  const home = homeWithDshMarker('sdw-00187-seq-home-');
+  const env = opencodeSessionEnv(home);
+  const envSnapshot = { ...env };
+
+  const first = dispatch00187('auto', env, taskContext00187({ taskId: 'task-1-impl' })).envelope;
+  // Abandonment: a fresh dispatch runs later in the same session environment.
+  const second = dispatch00187('auto', env, taskContext00187({ taskId: 'task-1-impl-retry' })).envelope;
+
+  assert.equal(first.harness, 'opencode', 'The original dispatch must inherit the session harness');
+  assert.equal(second.harness, 'opencode', 'The re-dispatch must inherit the same session harness');
+  assert.equal(first.harness, second.harness, 'A re-dispatch must not change the detected harness');
+  assert.equal(harnessAdapters.detectHarness(env), 'opencode',
+    'Repeated detection in one session environment must stay stable');
+  assert.deepEqual(env, envSnapshot, 'Detection and dispatch must not mutate the injected env');
+});
+
+test('00187 AC3: no session or install markers keeps the exact generic fallback', () => {
+  assert.ok(harnessAdapters, 'harness_adapters module must be available');
+  const home = isolatedHome('sdw-00187-ac3-home-');
+  const env = neutralEnv(home);
+
+  assert.equal(harnessAdapters.detectHarness(env), 'generic',
+    'An environment with no session or install marker must resolve to generic');
+
+  const diagnostics = harnessAdapters.diagnoseHarness(env);
+  assert.equal(diagnostics.adapter, 'generic',
+    `Diagnostics must report the exact generic fallback: ${JSON.stringify(diagnostics)}`);
+  assert.equal(diagnostics.marker, null,
+    'An unmatched environment must report no winning marker');
+  assert.deepEqual(diagnostics.matches, [],
+    'No adapter may be reported as matching');
+
+  const { envelope } = dispatch00187('auto', env);
+  assert.equal(envelope.harness, 'generic', 'Auto dispatch with no marker must stay generic');
+  assert.equal(envelope.mode, 'instruction', 'The generic fallback is instruction-mode');
+  assert.equal(envelope.instruction,
+    `Read ${PROMPT_FILE_00187} and execute it exactly as written, then report back per its report contract.`,
+    `The generic fallback must carry the exact prompt instruction: ${JSON.stringify(envelope)}`);
+});
+
+test('00187 AC4: an explicit configured adapter overrides session-based detection', () => {
+  assert.ok(harnessAdapters, 'harness_adapters module must be available');
+  const home = homeWithDshMarker('sdw-00187-ac4-home-');
+  const env = opencodeSessionEnv(home);
+
+  const explicitDsh = dispatch00187('dsh', env).envelope;
+  assert.equal(explicitDsh.harness, 'dsh',
+    'An explicit dsh adapter must win even in an OpenCode session');
+  assert.ok(explicitDsh.command.startsWith('dsh headless'),
+    `Explicit dsh must keep its CLI command: ${explicitDsh.command}`);
+
+  const explicitOpencode = dispatch00187('opencode', env).envelope;
+  assert.equal(explicitOpencode.harness, 'opencode',
+    'An explicit opencode adapter must keep resolving to opencode');
+  assert.ok(explicitOpencode.command.startsWith('opencode run'),
+    `Explicit opencode must keep its CLI command: ${explicitOpencode.command}`);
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
- Recorded gate: status passed; scope affected; selected suites ; total tests 164; duration 190208 ms.
- Do not rerun the full test suite. You may run affected or targeted suites only.
