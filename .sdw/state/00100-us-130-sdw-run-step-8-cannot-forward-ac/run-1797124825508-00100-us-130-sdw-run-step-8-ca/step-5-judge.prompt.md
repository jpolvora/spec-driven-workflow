# Conformance judge — 00100-us-130-sdw-run-step-8-cannot-forward-ac

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (1)
- AC1: The system shall deliver requirements for remote work item #130: sdw-run Step 8 cannot forward --ack-prepare (prePrDiscovery=block uncompletable via sdw-run)

## Code diff (2 file(s), 13632 byte(s))

### Touched files
- skills/sdw-run/scripts/sdw_run.cjs
- tests/sdw_run_ack_prepare.test.cjs

```diff
diff --git a/skills/sdw-run/scripts/sdw_run.cjs b/skills/sdw-run/scripts/sdw_run.cjs
index eef578d..4d91312 100644
--- a/skills/sdw-run/scripts/sdw_run.cjs
+++ b/skills/sdw-run/scripts/sdw_run.cjs
@@ -125,7 +125,8 @@ function parseArgs(args) {
     skillsRoot: null,
     implementationMode: null,
     refineMode: false,
-    newRun: false
+    newRun: false,
+    ackPrepare: undefined
   };
 
   const positional = [];
@@ -189,6 +190,8 @@ function parseArgs(args) {
     else if (arg.startsWith('--review-max-iterations=')) result.reviewMaxIterations = parseInt(arg.slice(24), 10);
     else if (arg === '--reason') result.reason = args[++i];
     else if (arg.startsWith('--reason=')) result.reason = arg.slice(9);
+    else if (arg === '--ack-prepare') result.ackPrepare = args[++i] || '';
+    else if (arg.startsWith('--ack-prepare=')) result.ackPrepare = arg.slice(14);
     else if (arg === '--spec') result.spec = args[++i];
     else if (arg.startsWith('--spec=')) result.spec = arg.slice(7);
     else if (arg === '--step') result.step = parseInt(args[++i], 10);
@@ -239,6 +242,16 @@ function parseArgs(args) {
   return result;
 }
 
+// --ack-prepare is optional; when present it must carry a non-empty note
+// (spec 00100 AC1). Absent (undefined/null) forwards nothing at Step 8.
+function ackPrepareError(options) {
+  if (!options || options.ackPrepare === undefined || options.ackPrepare === null) return null;
+  if (typeof options.ackPrepare !== 'string' || !options.ackPrepare.trim()) {
+    return '--ack-prepare requires a non-empty note value (missing or empty note)';
+  }
+  return null;
+}
+
 function getBaseCommit(projectRoot) {
   try {
     return execSync('git rev-parse HEAD', { cwd: projectRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
@@ -1075,6 +1088,12 @@ function refuseDagPlan(targetRoot, state, plan, options) {
 }
 
 function cmdRun(options) {
+  const ackError = ackPrepareError(options);
+  if (ackError) {
+    console.error(`[sdw-run] Error: ${ackError}`);
+    options._runResult = { error: ackError };
+    return 1;
+  }
   let targetRoot = options.root ? path.resolve(options.root) : process.cwd();
   const sourceRoot = targetRoot;
   let sandboxMeta = null;
@@ -3064,6 +3083,7 @@ function cmdRun(options) {
           ...(wantPoll ? ['--poll-pr'] : []),
           ...(wantMerge ? ['--merge'] : []),
           ...(options.dryRun || options.sandbox || options._sandbox ? ['--dry-run'] : []),
+          ...(options.ackPrepare ? ['--ack-prepare', options.ackPrepare] : []),
           '--json'
         ];
 
@@ -3924,6 +3944,11 @@ function cmdTaskFinish(options) {
 }
 
 function cmdResume(options) {
+  const ackError = ackPrepareError(options);
+  if (ackError) {
+    console.error(`[sdw-run] Error: ${ackError}`);
+    return 1;
+  }
   const targetRoot = options.root ? path.resolve(options.root) : process.cwd();
   let state = null;
   if (options.runId) {
@@ -4964,6 +4989,7 @@ Options:
   --step <n>             Start or run specific step (1-8)
   --min-score <n>        Minimum acceptable conformance score (default: 8)
   --poll-pr              Enable remote PR review polling
+  --ack-prepare <note>   Forward acknowledgement note to sdw-ship-pr at Step 8 (run/resume)
   --abort-on-gaps        Halt at grilling gate if decision gaps are detected (ignored in unattended mode)
   --simulate-failure     Simulate subagent unrecoverable failure for testing
   --latest               (status/resume/task finish) Target the most recent run state
@@ -5074,6 +5100,7 @@ module.exports = {
   cmdSandbox,
   cmdDagPreview,
   printRunDryRunPlan,
+  parseArgs,
   showHelp,
   loadProjectConfig,
   resolveSpecPath,
diff --git a/tests/sdw_run_ack_prepare.test.cjs b/tests/sdw_run_ack_prepare.test.cjs
new file mode 100644
index 0000000..8af1c2e
--- /dev/null
+++ b/tests/sdw_run_ack_prepare.test.cjs
@@ -0,0 +1,198 @@
+'use strict';
+
+// Spec 00100 (issue #130) AC1: sdw-run Step 8 cannot forward --ack-prepare
+// (prePrDiscovery=block uncompletable via sdw-run). Expected:
+// `sdw-run run/resume --ack-prepare "<note>"` is accepted and forwarded to
+// the delegated sdw-ship-pr invocation, so block-mode prepare obligations
+// are acknowledgeable inside the pipeline. Malformed use (flag without a
+// note) is rejected with a descriptive error (spec Test Plan).
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const fs = require('fs');
+const path = require('path');
+const os = require('os');
+const { spawnSync } = require('child_process');
+
+const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
+const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
+
+const RUN_CLI = path.join(__dirname, '..', 'skills', 'sdw-run', 'scripts', 'sdw_run.cjs');
+const NOTE = 'Completed prepare obligations (release checklist run)';
+const SLUG = 'ack-prepare-demo';
+
+// Spec 027: Step 5 delegates scoring to a judge; wire the deterministic stub
+// so the integration runs reach Step 8 unattended.
+require('./fixtures/judge_env.cjs').installJudgeEnv();
+const JUDGE_STUB = path.resolve(__dirname, 'fixtures', 'judge_stub.cjs');
+function judgeScoring(mode = 'all') {
+  return { judgeCommand: `node "${JUDGE_STUB}" {promptFile} {verdictFile} ${mode}` };
+}
+
+function captureAll(fn) {
+  const chunks = [];
+  const originals = { log: console.log, warn: console.warn, error: console.error };
+  console.log = (...args) => chunks.push(args.join(' '));
+  console.warn = (...args) => chunks.push(args.join(' '));
+  console.error = (...args) => chunks.push(args.join(' '));
+  try {
+    return { result: fn(), output: chunks.join('\n') };
+  } finally {
+    console.log = originals.log;
+    console.warn = originals.warn;
+    console.error = originals.error;
+  }
+}
+
+function writeDemoSpec(root) {
+  const specsDir = path.join(root, '.sdw', 'specs');
+  fs.mkdirSync(specsDir, { recursive: true });
+  fs.writeFileSync(path.join(specsDir, `${SLUG}.md`), [
+    '---',
+    `slug: ${SLUG}`,
+    `title: ${SLUG}`,
+    '---',
+    `# ${SLUG}`,
+    '',
+    '## Acceptance Criteria',
+    '',
+    '- AC1: The system shall forward --ack-prepare to sdw-ship-pr.',
+    ''
+  ].join('\n'), 'utf8');
+}
+
+// Runs one full sdw-run pipeline in-process against a fake skills root whose
+// sdw-ship-pr stub captures its argv and reports a delivered PR. Returns the
+// exit code, the captured ship-pr argv, and the final run state.
+function runWithFakeShipPr({ ackPrepare } = {}) {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-run-ack-prepare-'));
+  try {
+    writeDemoSpec(root);
+    fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
+      scmProvider: 'none',
+      prePrDiscovery: 'block'
+    }, null, 2), 'utf8');
+
+    // Fake skills root: every real skill is linked through, except
+    // sdw-ship-pr, which is replaced by a stub recording its argv.
+    const realSkillsRoot = path.join(__dirname, '..', 'skills');
+    const fakeRoot = path.join(root, 'fake-skills');
+    fs.mkdirSync(fakeRoot, { recursive: true });
+    for (const entry of fs.readdirSync(realSkillsRoot)) {
+      if (!entry.startsWith('sdw-')) continue;
+      const realEntry = path.join(realSkillsRoot, entry);
+      if (!fs.statSync(realEntry).isDirectory()) continue;
+      if (entry === 'sdw-ship-pr') continue;
+      fs.symlinkSync(realEntry, path.join(fakeRoot, entry), 'dir');
+    }
+    const fakeShipDir = path.join(fakeRoot, 'sdw-ship-pr', 'scripts');
+    fs.mkdirSync(fakeShipDir, { recursive: true });
+    fs.writeFileSync(path.join(fakeRoot, 'sdw-ship-pr', 'SKILL.md'), '# sdw-ship-pr (fake)\n', 'utf8');
+    const argvFile = path.join(root, 'ship-argv.json');
+    fs.writeFileSync(path.join(fakeShipDir, 'sdw_ship_pr.cjs'), [
+      "'use strict';",
+      "const fs = require('fs');",
+      `try { fs.writeFileSync(${JSON.stringify(argvFile)}, JSON.stringify(process.argv)); } catch (e) {}`,
+      'const report = {',
+      '  success: true,',
+      "  shipStatus: 'delivered',",
+      '  blocking: false,',
+      '  pushed: false,',
+      `  pullRequest: { number: 130, url: 'https://example.invalid/pull/130', head: 'feature/${SLUG}', base: 'develop', reused: false, dryRun: false }`,
+      '};',
+      'console.log(JSON.stringify(report));',
+      ''
+    ].join('\n'), 'utf8');
+
+    const runId = `run-${Date.now()}-${SLUG}`;
+    const { result: exitCode, output } = captureAll(() => sdwRun.cmdRun({
+      root,
+      specPath: `.sdw/specs/${SLUG}.md`,
+      runId,
+      skillsRoot: fakeRoot,
+      minScore: 0,
+      skipReview: true,
+      skipPr: false,
+      ...(ackPrepare !== undefined ? { ackPrepare } : {}),
+      implementation: {
+        mode: 'command',
+        segregateTests: false,
+        command: `node -e "const fs = require('fs'); fs.writeFileSync(process.env.SDW_EVIDENCE_FILE, JSON.stringify({ taskId: process.env.SDW_TASK_ID, acIds: ['AC1'], filesChanged: ['.sdw/specs/${SLUG}.md'], summary: 'ack prepare demo done' }));"`
+      },
+      scoring: judgeScoring()
+    }));
+
+    const shipArgv = fs.existsSync(argvFile)
+      ? JSON.parse(fs.readFileSync(argvFile, 'utf8'))
+      : null;
+    const state = stateManager.loadRunState(root, runId);
+    return { exitCode, shipArgv, state, output };
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+}
+
+test('00100 AC1: sdw-run parseArgs accepts --ack-prepare for run and resume without swallowing the note as a positional', () => {
+  assert.equal(typeof sdwRun.parseArgs, 'function', 'sdw-run must export parseArgs (as the other skill CLIs do) so its option contract is testable');
+
+  const runParsed = sdwRun.parseArgs(['run', `.sdw/specs/${SLUG}.md`, '--ack-prepare', 'Ran the release checklist']);
+  assert.equal(runParsed.subcommand, 'run');
+  assert.equal(runParsed.specPath, `.sdw/specs/${SLUG}.md`, 'the acknowledgement note must not be treated as a positional spec path');
+  assert.equal(runParsed.ackPrepare, 'Ran the release checklist', 'run --ack-prepare "<note>" must be parsed into ackPrepare');
+
+  const resumeParsed = sdwRun.parseArgs(['resume', '--run-id', 'run-ack-1', '--ack-prepare=prepare obligations done']);
+  assert.equal(resumeParsed.subcommand, 'resume');
+  assert.equal(resumeParsed.runId, 'run-ack-1');
+  assert.equal(resumeParsed.ackPrepare, 'prepare obligations done', 'resume --ack-prepare=<note> must be parsed into ackPrepare');
+
+  const absent = sdwRun.parseArgs(['run', `.sdw/specs/${SLUG}.md`]);
+  assert.ok(!absent.ackPrepare, 'without the flag ackPrepare stays unset, so nothing is forwarded spuriously');
+});
+
+test('00100 AC1: sdw-run help documents --ack-prepare', () => {
+  assert.equal(typeof sdwRun.showHelp, 'function', 'sdw-run must export showHelp');
+  const { output } = captureAll(() => sdwRun.showHelp());
+  assert.match(output, /--ack-prepare[^\n]*note/i, 'help must list --ack-prepare so operators can discover the forwarding option');
+});
+
+test('00100 AC1: sdw-run Step 8 forwards --ack-prepare "<note>" verbatim to sdw-ship-pr', () => {
+  const { exitCode, shipArgv, state } = runWithFakeShipPr({ ackPrepare: NOTE });
+  assert.equal(exitCode, 0, 'the run completes when Step 8 delegates delivery to sdw-ship-pr');
+  assert.ok(Array.isArray(shipArgv), 'the fake sdw-ship-pr was invoked through the skills root and captured its argv');
+  const idx = shipArgv.indexOf('--ack-prepare');
+  assert.notEqual(idx, -1, `Step 8 must forward --ack-prepare to sdw-ship-pr; captured argv: ${JSON.stringify(shipArgv)}`);
+  assert.equal(shipArgv[idx + 1], NOTE, 'the note is forwarded verbatim as a single argv element (no shell splitting)');
+  assert.equal(state && state.status, 'completed', 'the run state completes through Step 8');
+});
+
+test('00100 AC1: sdw-run Step 8 does not forward --ack-prepare when the option is absent', () => {
+  const { exitCode, shipArgv } = runWithFakeShipPr({});
+  assert.equal(exitCode, 0, 'the run completes without an acknowledgement');
+  assert.ok(Array.isArray(shipArgv), 'the fake sdw-ship-pr was invoked and captured its argv');
+  assert.equal(shipArgv.includes('--ack-prepare'), false, 'no --ack-prepare flag is invented when the operator did not supply one');
+});
+
+test('00100 AC1: sdw-run CLI rejects --ack-prepare without a note with a descriptive error', () => {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-run-ack-prepare-reject-'));
+  try {
+    writeDemoSpec(root);
+    fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({ scmProvider: 'none' }, null, 2), 'utf8');
+    const malformedForms = [
+      ['--ack-prepare'],
+      ['--ack-prepare='],
+      ['--ack-prepare', '']
+    ];
+    for (const extra of malformedForms) {
+      const proc = spawnSync(process.execPath, [
+        RUN_CLI, 'run', `.sdw/specs/${SLUG}.md`, '--root', root, ...extra
+      ], { cwd: root, encoding: 'utf8', timeout: 60000 });
+      const combined = `${proc.stdout || ''}\n${proc.stderr || ''}`;
+      const label = JSON.stringify(extra);
+      assert.notEqual(proc.status, 0, `malformed ${label} must be rejected with a non-zero exit; output:\n${combined}`);
+      assert.match(combined, /--ack-prepare/, `the rejection for ${label} must name the --ack-prepare option; output:\n${combined}`);
+      assert.match(combined, /requires|note|value|empty|missing/i, `the rejection for ${label} must explain that a note value is required; output:\n${combined}`);
+    }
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
