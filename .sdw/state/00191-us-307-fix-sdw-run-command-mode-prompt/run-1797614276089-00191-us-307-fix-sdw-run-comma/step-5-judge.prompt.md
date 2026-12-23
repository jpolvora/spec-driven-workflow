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

# Conformance judge — 00191-us-307-fix-sdw-run-command-mode-prompt

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (4)
- AC1: When the report contract text lacks an expected command-mode anchor, the rewrite helper shall throw an error naming each missing anchor instead of returning partially rewritten text.
- AC2: When both anchors are present, the helper shall return text with `Reply to the CLI` and `the CLI will abandon` wording that matches the current command-mode prompt byte-for-byte.
- AC3: The system shall keep subagent-mode and legacy no-mode prompt rendering unchanged, with golden prompt hash pins passing unmodified.
- AC4: The full `npm test` suite shall pass on Node 22.

## Code diff (2 file(s), 11818 byte(s))

### Touched files
- skills/sdw-run/scripts/implementation_runner.cjs
- tests/sdw_run_implementation.test.cjs

```diff
diff --git a/skills/sdw-run/scripts/implementation_runner.cjs b/skills/sdw-run/scripts/implementation_runner.cjs
index 961e113..6be4a13 100644
--- a/skills/sdw-run/scripts/implementation_runner.cjs
+++ b/skills/sdw-run/scripts/implementation_runner.cjs
@@ -91,6 +91,35 @@ function resolveTaskBriefRole(task, refineMode) {
   return null;
 }
 
+/**
+ * Rewrites the shared report contract for command-mode workers (Spec 00191).
+ *
+ * Both parent-addressed anchors must be present. A missing anchor fails closed:
+ * String.replace silently no-ops on an absent pattern, which would emit a
+ * parent-worded contract to a command-mode worker while the terminal section
+ * names the CLI as submitter.
+ */
+function applyCommandModeReportContract(reportContract) {
+  if (typeof reportContract !== 'string') {
+    throw new Error('applyCommandModeReportContract: report contract text must be a string');
+  }
+  const anchors = [
+    { from: 'Reply to the parent agent', to: 'Reply to the CLI' },
+    { from: 'the parent will abandon', to: 'the CLI will abandon' }
+  ];
+  const missing = anchors
+    .filter(anchor => !reportContract.includes(anchor.from))
+    .map(anchor => anchor.from);
+  if (missing.length > 0) {
+    throw new Error(`applyCommandModeReportContract: missing command-mode anchor(s): ${missing.join(', ')}`);
+  }
+  let rewritten = reportContract;
+  for (const anchor of anchors) {
+    rewritten = rewritten.replace(anchor.from, anchor.to);
+  }
+  return rewritten;
+}
+
 /**
  * Renders the dispatch prompt for a DAG task (Spec 028).
  *
@@ -352,9 +381,7 @@ function renderTaskPrompt(options) {
   if (dispatchMode === 'subagent') {
     submissionNextAction = 'The parent submits `task finish` from the evidence file path after the worker reports; do not run it yourself.';
   } else if (dispatchMode === 'command') {
-    reportContract = reportContract
-      .replace('Reply to the parent agent', 'Reply to the CLI')
-      .replace('the parent will abandon', 'the CLI will abandon');
+    reportContract = applyCommandModeReportContract(reportContract);
     submissionNextAction = 'The CLI accepts the evidence file and submits the task after the subprocess exits; do not run `task finish` from the subprocess.';
   }
   prompt += `${reportContract}\n`;
@@ -843,6 +870,7 @@ function executeTaskCommand(options) {
 
 module.exports = {
   normalizePromptPaths,
+  applyCommandModeReportContract,
   renderTaskPrompt,
   collectModifiedPaths,
   captureDispatchBaseline,
diff --git a/tests/sdw_run_implementation.test.cjs b/tests/sdw_run_implementation.test.cjs
index d80deea..883ad5e 100644
--- a/tests/sdw_run_implementation.test.cjs
+++ b/tests/sdw_run_implementation.test.cjs
@@ -1112,3 +1112,156 @@ test('00190 AC4: host-submitted task finish accepts and checkpoints exactly once
     fs.rmSync(root, { recursive: true, force: true });
   }
 });
+
+// ---------------------------------------------------------------------------
+// 00191 AC1/AC2: the command-mode report-contract rewrite is fail-closed.
+//
+// The shared report-contract template ("skills/sdw-run/templates/report-contract.md")
+// carries two anchor substrings. A dedicated exported helper must apply both
+// replacements and throw an error naming any anchor that is absent, instead of
+// the old inline chained String.replace calls that silently no-op when the
+// template prose changes (which would emit a parent-worded command prompt).
+//
+// These tests call the producer named in the spec's Exact files and symbols
+// (implementation_runner.applyCommandModeReportContract) directly, plus the
+// black-box consumer path (renderTaskPrompt) for the byte-for-byte wording and
+// for the subagent/legacy regression guard. They deliberately pin the exact
+// current wording so a correct implementation must preserve it.
+// ---------------------------------------------------------------------------
+
+const COMMAND_CONTRACT_ANCHORS = [
+  { from: 'Reply to the parent agent', to: 'Reply to the CLI' },
+  { from: 'the parent will abandon', to: 'the CLI will abandon' }
+];
+
+function reportContractTemplate191() {
+  return fs.readFileSync(
+    path.join(__dirname, '..', 'skills', 'sdw-run', 'templates', 'report-contract.md'),
+    'utf8'
+  );
+}
+
+function expectedCommandContract191(text) {
+  let out = text;
+  for (const anchor of COMMAND_CONTRACT_ANCHORS) out = out.replace(anchor.from, anchor.to);
+  return out;
+}
+
+test('00191 AC2: applyCommandModeReportContract is exported and rewrites both present anchors byte-for-byte', () => {
+  const helper = implementationRunner.applyCommandModeReportContract;
+  assert.equal(typeof helper, 'function',
+    'implementation_runner must export applyCommandModeReportContract for direct unit tests');
+  const template = reportContractTemplate191();
+  for (const anchor of COMMAND_CONTRACT_ANCHORS) {
+    assert.ok(template.includes(anchor.from), `setup: template must still carry anchor "${anchor.from}"`);
+  }
+  const actual = helper(template);
+  assert.equal(actual, expectedCommandContract191(template),
+    'both anchors are rewritten to the exact current command-mode wording, byte-for-byte');
+  assert.ok(actual.includes('Reply to the CLI'), 'output uses the current "Reply to the CLI" wording');
+  assert.ok(actual.includes('the CLI will abandon'), 'output uses the current "the CLI will abandon" wording');
+  assert.ok(!actual.includes('Reply to the parent agent'), 'no parent-agent wording survives');
+  assert.ok(!actual.includes('the parent will abandon'), 'no parent-will-abandon wording survives');
+});
+
+test('00191 AC1: text missing the first anchor throws naming it, never a silently rewritten string', () => {
+  const helper = implementationRunner.applyCommandModeReportContract;
+  assert.equal(typeof helper, 'function',
+    'implementation_runner must export applyCommandModeReportContract for direct unit tests');
+  // Retains the second anchor but drops "Reply to the parent agent".
+  const input = 'Report to the operator in one line.\nthe parent will abandon and re-dispatch is still here.';
+  assert.throws(() => helper(input), (err) => {
+    assert.ok(err instanceof Error, 'a missing anchor throws an Error, not a returned string');
+    assert.match(err.message, /Reply to the parent agent/, 'the error names the missing first anchor');
+    return true;
+  }, 'the helper fails closed instead of returning parent-worded text');
+});
+
+test('00191 AC1: text missing the second anchor throws naming it, never a first-only partial rewrite', () => {
+  const helper = implementationRunner.applyCommandModeReportContract;
+  assert.equal(typeof helper, 'function',
+    'implementation_runner must export applyCommandModeReportContract for direct unit tests');
+  // Retains the first anchor but drops "the parent will abandon".
+  const input = 'Reply to the parent agent with a compact report.\nOnly the first anchor is present.';
+  assert.throws(() => helper(input), (err) => {
+    assert.ok(err instanceof Error, 'a missing anchor throws an Error, not a returned string');
+    assert.match(err.message, /the parent will abandon/, 'the error names the missing second anchor');
+    return true;
+  }, 'the helper fails closed instead of returning a partially rewritten string');
+});
+
+test('00191 AC1: text with neither anchor throws naming both, not returned unchanged', () => {
+  const helper = implementationRunner.applyCommandModeReportContract;
+  assert.equal(typeof helper, 'function',
+    'implementation_runner must export applyCommandModeReportContract for direct unit tests');
+  const input = 'A custom report contract with no mode anchors.\nNo ownership wording here.';
+  assert.throws(() => helper(input), (err) => {
+    assert.ok(err instanceof Error, 'a missing-anchors input throws an Error');
+    assert.match(err.message, /Reply to the parent agent/, 'the error names the first missing anchor');
+    assert.match(err.message, /the parent will abandon/, 'the error names the second missing anchor');
+    return true;
+  }, 'both missing anchors are named in a single error');
+});
+
+test('00191 AC1: a re-render after the template loses an anchor fails loudly instead of mixing wordings', () => {
+  const helper = implementationRunner.applyCommandModeReportContract;
+  assert.equal(typeof helper, 'function',
+    'implementation_runner must export applyCommandModeReportContract for direct unit tests');
+  const good = reportContractTemplate191();
+  const first = helper(good);
+  assert.equal(first, expectedCommandContract191(good), 'the first attempt rewrites a template with both anchors');
+
+  // Model a template prose edit between two dispatches that removes the first anchor.
+  const edited = good.replace('Reply to the parent agent with a compact report', 'Reply with a compact report');
+  assert.ok(!edited.includes('Reply to the parent agent'), 'setup: edited prose lost the first anchor');
+  assert.ok(edited.includes('the parent will abandon'), 'setup: the second anchor is still present');
+  assert.throws(() => helper(edited), (err) => {
+    assert.ok(err instanceof Error);
+    assert.match(err.message, /Reply to the parent agent/, 'the later render names the vanished anchor');
+    return true;
+  }, 'the later render fails loudly instead of emitting a parent-worded command prompt');
+});
+
+test('00191 AC2/AC3: renderTaskPrompt command mode emits CLI wording while subagent and legacy modes keep parent wording', () => {
+  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00191-mode-'));
+  try {
+    const baseOptions = {
+      targetRoot: dir,
+      stateDir: path.join(dir, '.sdw', 'state'),
+      specSlug: '00191-mode',
+      runId: 'run-00191-mode',
+      specPath: '.sdw/specs/00191-mode.md',
+      enableTestingFeatures: true,
+      task: {
+        id: 'task-1-impl', role: 'implementation', title: 'Implement',
+        coveredAcs: ['AC1'], targetFiles: ['lib/a.cjs']
+      },
+      specAcs: [{ id: 'AC1', text: 'The system shall fail closed on missing command-mode anchors.' }],
+      taskStates: {}
+    };
+    const render = (dispatchMode) => {
+      const options = dispatchMode ? { ...baseOptions, dispatchMode } : { ...baseOptions };
+      return fs.readFileSync(implementationRunner.renderTaskPrompt(options).promptFileAbs, 'utf8');
+    };
+    const reportSection = (text) => text.slice(
+      text.indexOf('## Report Contract'), text.indexOf('## Finish Command')
+    );
+
+    const command = render('command');
+    const commandReport = reportSection(command);
+    assert.ok(commandReport.includes('Reply to the CLI'), 'command mode report contract uses "Reply to the CLI"');
+    assert.ok(commandReport.includes('the CLI will abandon'), 'command mode report contract uses "the CLI will abandon"');
+    assert.ok(!commandReport.includes('Reply to the parent agent'), 'command mode has no parent-agent wording');
+    assert.ok(!commandReport.includes('the parent will abandon'), 'command mode has no parent-will-abandon wording');
+
+    // The two unchanged modes keep the template's parent wording byte-for-byte.
+    const subagentReport = reportSection(render('subagent'));
+    assert.ok(subagentReport.includes('Reply to the parent agent'), 'subagent mode keeps the original wording');
+    assert.ok(subagentReport.includes('the parent will abandon'), 'subagent mode keeps the original abandon wording');
+    const legacyReport = reportSection(render(null));
+    assert.ok(legacyReport.includes('Reply to the parent agent'), 'legacy no-mode keeps the original wording');
+    assert.ok(legacyReport.includes('the parent will abandon'), 'legacy no-mode keeps the original abandon wording');
+  } finally {
+    fs.rmSync(dir, { recursive: true, force: true });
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
- Recorded gate: status passed; scope affected; selected suites tests/my_test.test.cjs, tests/sdw_00161_parallel_dag_finish.test.cjs, tests/sdw_00161_parallel_dag_resume.test.cjs, tests/sdw_00161_parallel_dag_worktree_cleanup.test.cjs, tests/sdw_00168_preflight_staleness.test.cjs, tests/sdw_00169_task_write_set.test.cjs, tests/sdw_effort_variants.test.cjs, tests/sdw_enable_testing_features.test.cjs, tests/sdw_invariants_brief_quality.test.cjs, tests/sdw_run_evidence_schema.test.cjs, tests/sdw_run_implementation.test.cjs, tests/sdw_run_no_change_finish.test.cjs, tests/sdw_run_prompt_templates.test.cjs, tests/sdw_sandbox.test.cjs, tests/sdw_step_artifacts.test.cjs, tests/sdw_worker_environment.test.cjs; total tests 164; duration 69750 ms.
- Do not rerun the full test suite. You may run affected or targeted suites only.
