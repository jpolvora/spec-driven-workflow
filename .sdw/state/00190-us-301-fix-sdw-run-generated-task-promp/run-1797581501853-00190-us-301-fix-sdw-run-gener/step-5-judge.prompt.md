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

# Conformance judge — 00190-us-301-fix-sdw-run-generated-task-promp

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (6)
- AC1: The system shall not instruct a subagent-mode worker to run `task finish` in its generated prompt; the prompt shall state that the parent/host submits `task finish` from the evidence path after the worker report.
- AC2: The system shall render command-mode prompt submission instructions matching the audited command-mode contract, with the owning submitter named explicitly.
- AC3: The system shall keep generated prompts internally consistent: the Report Contract and the terminal submission section shall name the same submitter and the same next action.
- AC4: When a subagent worker writes evidence and reports, the host-submitted `task finish` shall accept and checkpoint exactly once, as today.
- AC5: The system shall keep prompt rendering deterministic per mode, and prompt-hash pin tests shall pass with pins updated only where the ownership wording intentionally changed.
- AC6: The system shall pass the full `npm test` suite on Node 22.

## Code diff (5 file(s), 23243 byte(s))

### Touched files
- skills/sdw-run/scripts/implementation_runner.cjs
- skills/sdw-run/scripts/sdw_run.cjs
- tests/sdw_run_evidence_schema.test.cjs
- tests/sdw_run_implementation.test.cjs
- tests/sdw_step_artifacts.test.cjs

```diff
diff --git a/skills/sdw-run/scripts/implementation_runner.cjs b/skills/sdw-run/scripts/implementation_runner.cjs
index 043f7a4..961e113 100644
--- a/skills/sdw-run/scripts/implementation_runner.cjs
+++ b/skills/sdw-run/scripts/implementation_runner.cjs
@@ -97,7 +97,8 @@ function resolveTaskBriefRole(task, refineMode) {
  * The prompt is a complete brief: assigned criteria verbatim, the criteria it
  * must not regress, its target files, a scope fence, dependency context,
  * partial progress inherited from an abandoned dispatch, explicit prohibitions,
- * an honest evidence template, a report contract, and the finish command.
+ * an honest evidence template, a report contract, and a mode-aware terminal
+ * submission section naming the owner of `task finish`.
  */
 function renderTaskPrompt(options) {
   const {
@@ -341,13 +342,36 @@ function renderTaskPrompt(options) {
     prompt += 'Turbo evidence gate: `acEvidence` must map EVERY assigned acceptance criterion to a non-empty pointer naming an existing project-relative file, optionally suffixed with `::testName` or `:line` (for example `skills/example.cjs::my test`). A missing or unresolvable pointer rejects acceptance before the checkpoint commit and names the uncovered criteria.\n\n';
   }
 
-  prompt += `${renderTemplate('report-contract')}\n\n`;
+  // Submission ownership follows the dispatch mode (spec 00190): the host
+  // submits in subagent mode, the CLI accepts the evidence file in command
+  // mode. With no explicit mode the legacy command-shaped section is kept for
+  // renderers that are not part of a dispatch run.
+  const dispatchMode = options.dispatchMode;
+  let reportContract = renderTemplate('report-contract');
+  let submissionNextAction = '';
+  if (dispatchMode === 'subagent') {
+    submissionNextAction = 'The parent submits `task finish` from the evidence file path after the worker reports; do not run it yourself.';
+  } else if (dispatchMode === 'command') {
+    reportContract = reportContract
+      .replace('Reply to the parent agent', 'Reply to the CLI')
+      .replace('the parent will abandon', 'the CLI will abandon');
+    submissionNextAction = 'The CLI accepts the evidence file and submits the task after the subprocess exits; do not run `task finish` from the subprocess.';
+  }
+  prompt += `${reportContract}\n`;
+  if (submissionNextAction) prompt += `${submissionNextAction}\n`;
+  prompt += `\n`;
 
   prompt += `## Finish Command\n`;
-  prompt += `Run this once the evidence file exists:\n`;
-  prompt += `\`\`\`bash\n`;
-  prompt += `node "${normalizePath(path.join(__dirname, 'sdw_run.cjs'))}" task finish --run-id ${runId} --task ${task.id} --evidence ${absolutePaths ? `"${evidenceDisplay}"` : evidenceFileRel}${absolutePaths ? ` --root "${normalizePath(root)}"` : ''}\n`;
-  prompt += `\`\`\`\n`;
+  if (dispatchMode === 'subagent') {
+    prompt += `Do not run \`task finish\` yourself. After the worker reports, the parent submits \`task finish\` from the evidence file path; the parent owns submission and the worker must not run it.\n`;
+  } else if (dispatchMode === 'command') {
+    prompt += `Do not run \`task finish\` from the subprocess. After the subprocess exits, the CLI accepts the evidence file and submits the task; the CLI owns submission and the subprocess must not run \`task finish\`.\n`;
+  } else {
+    prompt += `Run this once the evidence file exists:\n`;
+    prompt += `\`\`\`bash\n`;
+    prompt += `node "${normalizePath(path.join(__dirname, 'sdw_run.cjs'))}" task finish --run-id ${runId} --task ${task.id} --evidence ${absolutePaths ? `"${evidenceDisplay}"` : evidenceFileRel}${absolutePaths ? ` --root "${normalizePath(root)}"` : ''}\n`;
+    prompt += `\`\`\`\n`;
+  }
 
   const briefRole = resolveTaskBriefRole(task, refineMode);
   const taskModel = (task && task.model) || options.model;
diff --git a/skills/sdw-run/scripts/sdw_run.cjs b/skills/sdw-run/scripts/sdw_run.cjs
index 2281200..dd44029 100644
--- a/skills/sdw-run/scripts/sdw_run.cjs
+++ b/skills/sdw-run/scripts/sdw_run.cjs
@@ -2756,6 +2756,7 @@ function cmdRun(options) {
           specAcs,
           useWorktrees,
           taskWorktreeRel: wtInfo ? wtInfo.worktreeRel : null,
+          dispatchMode: 'command',
           testPatterns: (config.implementation && config.implementation.testPatterns) || undefined,
           config,
           model: task.model,
@@ -4907,6 +4908,7 @@ function dispatchNextTask(context) {
       taskStates: tasks,
       abandonments: dispatch.abandonments,
       absolutePaths: sandboxed,
+      dispatchMode: 'subagent',
       refineMode: Boolean(state.refineMode),
       testPatterns,
       config,
diff --git a/tests/sdw_run_evidence_schema.test.cjs b/tests/sdw_run_evidence_schema.test.cjs
index 45aad72..d35a536 100644
--- a/tests/sdw_run_evidence_schema.test.cjs
+++ b/tests/sdw_run_evidence_schema.test.cjs
@@ -285,3 +285,60 @@ test('00189 AC6: schema-completeness guard fails when a worker-actionable finish
   assert.deepEqual(missing, [],
     `worker-actionable fields accepted by task finish but missing from the generated prompt schema: ${missing.join(', ')}`);
 });
+
+// ---------------------------------------------------------------------------
+// 00190 AC5: prompt rendering stays deterministic per dispatch mode, and the
+// intentional ownership wording is confined to the report-contract/submission
+// tail. The no-mode (golden) render is covered by the hash pins in
+// tests/sdw_run_prompt_templates.test.cjs and is intentionally left unchanged.
+// ---------------------------------------------------------------------------
+test('00190 AC5: prompt rendering is byte-identical within each dispatch mode and differs only in the submission tail', () => {
+  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00190-mode-'));
+  try {
+    const renderFor = (dispatchMode) => {
+      const options = {
+        targetRoot: dir,
+        stateDir: path.join(dir, '.sdw', 'state'),
+        specSlug: '00190-mode',
+        runId: 'run-00190-mode',
+        specPath: '.sdw/specs/00190-mode.md',
+        enableTestingFeatures: true,
+        task: {
+          id: 'task-1-impl',
+          role: 'implementation',
+          title: 'Implement',
+          coveredAcs: ['AC1'],
+          targetFiles: ['lib/a.cjs']
+        },
+        specAcs: [{ id: 'AC1', text: 'The system shall render prompts deterministically per mode.' }],
+        taskStates: {}
+      };
+      if (dispatchMode) options.dispatchMode = dispatchMode;
+      return fs.readFileSync(implementationRunner.renderTaskPrompt(options).promptFileAbs, 'utf8');
+    };
+
+    const subagentFirst = renderFor('subagent');
+    const subagentSecond = renderFor('subagent');
+    const commandFirst = renderFor('command');
+    const commandSecond = renderFor('command');
+    assert.equal(subagentFirst, subagentSecond, 'two subagent renders of identical inputs are byte-identical');
+    assert.equal(commandFirst, commandSecond, 'two command renders of identical inputs are byte-identical');
+    assert.notEqual(subagentFirst, commandFirst, 'the two modes differ by ownership wording');
+
+    const sharedBrief = (text) => text.slice(0, text.indexOf('## Report Contract'));
+    assert.equal(sharedBrief(subagentFirst), sharedBrief(commandFirst),
+      'only the report-contract/submission tail differs; the shared brief is stable across modes');
+
+    assert.ok(!/task finish\s+--run-id/i.test(subagentFirst), 'subagent render has no runnable finish command');
+    assert.match(subagentFirst, /parent submits `task finish`/, 'subagent render names the parent as submitter');
+    assert.match(commandFirst, /CLI accepts the evidence file/, 'command render names the CLI as submitter');
+
+    // The legacy no-mode render keeps the golden command-shaped section, so the
+    // existing hash pins need no reconciliation after the mode-aware change.
+    const legacy = renderFor(null);
+    assert.match(legacy, /Run this once the evidence file exists/, 'no-mode render keeps the legacy submission section');
+    assert.match(legacy, /task finish --run-id/, 'no-mode render keeps the runnable finish command its pins hash');
+  } finally {
+    fs.rmSync(dir, { recursive: true, force: true });
+  }
+});
diff --git a/tests/sdw_run_implementation.test.cjs b/tests/sdw_run_implementation.test.cjs
index 6879bcd..d80deea 100644
--- a/tests/sdw_run_implementation.test.cjs
+++ b/tests/sdw_run_implementation.test.cjs
@@ -152,7 +152,13 @@ test('Spec 028 AC1, AC2, AC4, AC5, AC14, AC15, AC29: subagent mode dispatches ex
     assert.ok(!promptContent.includes('"status": "passed"'), 'The evidence template never pre-fills a passing test (AC22)');
     assert.ok(promptContent.includes('"status": ""'), 'The evidence status is not pre-filled (AC22, AC25)');
     assert.ok(promptContent.includes('`partial`') && promptContent.includes('`blocked`'), 'Allowed status values are documented (AC25)');
-    assert.ok(promptContent.includes('task finish --run-id'), 'The finish command is included (AC23)');
+    // 00190: this is a subagent-mode dispatch, so the terminal section is
+    // host-addressed. The worker must not receive a runnable finish command;
+    // the parent submits `task finish` after the worker reports.
+    assert.ok(!promptContent.includes('task finish --run-id'),
+      'a subagent prompt carries no runnable task finish command; the host owns submission (00190 AC1)');
+    assert.ok(promptContent.includes('parent submits `task finish`'),
+      'a subagent prompt names the parent as the submitting owner (00190 AC1)');
     assert.ok(promptContent.includes('sdw-rules'), 'The prompt requires the shared sdw-rules skill');
   } finally {
     fs.rmSync(tmpDir, { recursive: true, force: true });
@@ -867,3 +873,242 @@ test('00189 AC4: a prompt-documented no-change contract finishes an already-sati
     fs.rmSync(root, { recursive: true, force: true });
   }
 });
+
+// ---------------------------------------------------------------------------
+// 00190 AC1-AC3: a generated prompt must agree with the submission owner of
+// the dispatch mode it was rendered for. Subagent mode: the host submits
+// `task finish` after the worker reports, so the worker-addressed prompt must
+// not carry a runnable finish command. Command mode: the owning submitter is
+// named explicitly. Both modes: the Report Contract and the terminal
+// submission section name the same submitter and the same next action.
+//
+// These are black-box tests through both real render call sites in sdw_run.cjs
+// (command dispatch and `task next` subagent dispatch). They deliberately do
+// not assume the internal name of the mode/ownership option so a correct fix
+// is free to choose it.
+// ---------------------------------------------------------------------------
+
+function promptForDispatchedTask(root) {
+  const state = stateManager.findLatestRunState(root);
+  assert.ok(state && state.steps && state.steps[4], 'run state contains Step 4');
+  const tasks = state.steps[4].tasks || {};
+  const taskIds = Object.keys(tasks);
+  assert.ok(taskIds.length > 0, 'Step 4 recorded at least one dispatched task');
+  const taskId = (state.steps[4].dispatch && state.steps[4].dispatch.activeTaskId) || taskIds[0];
+  const promptRel = tasks[taskId].promptPath;
+  assert.ok(promptRel, `task ${taskId} records a prompt path`);
+  const promptAbs = path.resolve(root, promptRel);
+  assert.ok(fs.existsSync(promptAbs), `rendered prompt exists at ${promptRel}`);
+  return fs.readFileSync(promptAbs, 'utf8');
+}
+
+function subagentPromptFor(root, slug) {
+  createTestSpec(root, slug, 1);
+  const exitCode = sdwRun.cmdRun({
+    root,
+    specPath: `.sdw/specs/${slug}.md`,
+    skipReview: true,
+    skipPr: true
+  });
+  assert.equal(exitCode, 4, 'subagent mode pauses at the dispatch handoff');
+  return promptForDispatchedTask(root);
+}
+
+function commandPromptFor(root, slug) {
+  createTestSpec(root, slug, 1);
+  sdwRun.cmdRun({
+    root,
+    specPath: `.sdw/specs/${slug}.md`,
+    skipReview: true,
+    skipPr: true,
+    minScore: 0,
+    implementation: {
+      mode: 'command',
+      segregateTests: false,
+      command: `node -e "const fs=require('fs'); fs.writeFileSync(process.env.SDW_EVIDENCE_FILE, JSON.stringify({taskId: process.env.SDW_TASK_ID, acIds:['AC1'], filesChanged:['package.json'], summary:'00190 prompt fixture'})); fs.writeFileSync('package.json', JSON.stringify({name:'00190-fixture',version:'1.0.0',commandDone:true},null,2));"`
+    }
+  });
+  return promptForDispatchedTask(root);
+}
+
+function promptSections(prompt) {
+  const at = prompt.indexOf('## Report Contract');
+  assert.notEqual(at, -1, 'prompt has a Report Contract section');
+  const tail = prompt.slice(at);
+  const firstNewline = tail.indexOf('\n');
+  assert.ok(firstNewline >= 0, 'Report Contract section has body text');
+  const next = tail.indexOf('\n## ', firstNewline);
+  const report = next === -1 ? tail : tail.slice(0, next);
+  const terminal = next === -1 ? '' : tail.slice(next + 1);
+  assert.ok(terminal.trim(), 'prompt ends with a terminal submission section after the Report Contract');
+  return { report, terminal };
+}
+
+// "parent" and "host" are the same submitting owner in this protocol, so they
+// share one group: an implementation may name either in a section without
+// breaking the "same submitter" invariant.
+const SUBMITTER_OWNERS = [
+  { name: 'parentHost', re: /\b(?:parent|host)\b/i },
+  { name: 'CLI', re: /\bCLI\b/i },
+  { name: 'orchestrator', re: /\borchestrator\b/i }
+];
+
+function ownerNames(section) {
+  return SUBMITTER_OWNERS.filter(owner => owner.re.test(section)).map(owner => owner.name);
+}
+
+test('00190 AC1: subagent prompt carries no runnable task finish command addressed to the worker', () => {
+  const root = setupTestRepo();
+  try {
+    const prompt = subagentPromptFor(root, '00190-t1-subagent');
+    assert.ok(!/task finish\s+--run-id/i.test(prompt), 'no runnable `task finish --run-id` line in a worker-addressed prompt');
+    assert.ok(!/node[^\n]*sdw_run\.cjs[^\n]*task finish/i.test(prompt), 'no `node ... task finish` command line in a worker-addressed prompt');
+    const { terminal } = promptSections(prompt);
+    assert.ok(!/Run this once the evidence file exists/i.test(terminal),
+      'the terminal submission section does not invite the worker to run a finish command');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00190 AC1: subagent prompt states the parent/host submits task finish from the evidence path after the worker report', () => {
+  const root = setupTestRepo();
+  try {
+    const prompt = subagentPromptFor(root, '00190-t2-subagent');
+    const { terminal } = promptSections(prompt);
+    assert.match(terminal, /task finish/i, 'terminal section names the submission command');
+    assert.match(terminal, /\bsubmit/i, 'terminal section states who submits');
+    assert.match(terminal, /\b(parent|host)\b/i, 'terminal section names the parent/host as the submitting owner');
+    assert.match(terminal, /evidence/i, 'terminal section points at the evidence path');
+    assert.match(terminal, /report/i, 'terminal section sequences submission after the worker report');
+    assert.match(terminal, /\b(?:do not|don't|must not|never)\b[\s\S]{0,60}\brun\b/i,
+      'terminal section explicitly tells the worker not to run it');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00190 AC2: command-mode terminal submission section names the owning submitter explicitly', () => {
+  const root = setupTestRepo();
+  try {
+    const prompt = commandPromptFor(root, '00190-t3-command');
+    const { terminal } = promptSections(prompt);
+    assert.match(terminal, /\bsubmit/i, 'command-mode terminal section explicitly states who submits');
+    assert.ok(ownerNames(terminal).length > 0,
+      `command-mode terminal section names an owning submitter; got owners=[${ownerNames(terminal)}]`);
+    assert.match(terminal, /evidence/i, 'command-mode terminal section points at the evidence path');
+    assert.ok(/\b(?:do not|don't|must not|never)\b/i.test(terminal) || /\breason\b/i.test(terminal),
+      'command-mode section either tells the worker not to submit or documents why the named owner must submit');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00190 AC3: subagent Report Contract and terminal section name the same submitter and next action', () => {
+  const root = setupTestRepo();
+  try {
+    const prompt = subagentPromptFor(root, '00190-t4-subagent');
+    const { report, terminal } = promptSections(prompt);
+    const shared = ownerNames(report).filter(name => ownerNames(terminal).includes(name));
+    assert.ok(shared.length > 0,
+      `both sections name the same submitter; report=[${ownerNames(report)}], terminal=[${ownerNames(terminal)}]`);
+    assert.match(report, /task finish|submit/i, 'Report Contract names the submission next action');
+    assert.match(terminal, /task finish|submit/i, 'terminal section names the same submission next action');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00190 AC3: command-mode Report Contract and terminal section name the same submitter and next action', () => {
+  const root = setupTestRepo();
+  try {
+    const prompt = commandPromptFor(root, '00190-t5-command');
+    const { report, terminal } = promptSections(prompt);
+    const shared = ownerNames(report).filter(name => ownerNames(terminal).includes(name));
+    assert.ok(shared.length > 0,
+      `both sections name the same submitter; report=[${ownerNames(report)}], terminal=[${ownerNames(terminal)}]`);
+    assert.match(report, /task finish|submit/i, 'Report Contract names the submission next action');
+    assert.match(terminal, /task finish|submit/i, 'terminal section names the same submission next action');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+// ---------------------------------------------------------------------------
+// 00190 AC4: mode-aware prompt text must not change the host submission flow.
+// A subagent worker writes evidence and reports; the host submits `task finish`
+// once, which accepts and checkpoints exactly once. A second host submission is
+// rejected and cannot create a second checkpoint. The worker brief carries no
+// runnable finish command, so this host path is the only submission path.
+// ---------------------------------------------------------------------------
+test('00190 AC4: host-submitted task finish accepts and checkpoints exactly once for a subagent-dispatched task', () => {
+  const root = setupTestRepo();
+  try {
+    createTestSpec(root, '00190-t6-ac4', 1);
+    const pauseCode = sdwRun.cmdRun({
+      root,
+      specPath: '.sdw/specs/00190-t6-ac4.md',
+      skipReview: true,
+      skipPr: true
+    });
+    assert.equal(pauseCode, 4, 'subagent mode pauses at the dispatch handoff');
+
+    const prompt = promptForDispatchedTask(root);
+    assert.ok(!/task finish\s+--run-id/i.test(prompt),
+      'the worker brief carries no runnable finish command; only the host may submit');
+
+    const state = stateManager.findLatestRunState(root);
+    const taskId = state.steps[4].dispatch.activeTaskId;
+    assert.ok(taskId, 'a task is dispatched for the host to submit');
+
+    fs.writeFileSync(path.join(root, 'impl-00190.cjs'), 'module.exports = 1;\n', 'utf8');
+    const evidenceRel = '.sdw/state/00190-t6-ac4.evidence.json';
+    fs.writeFileSync(path.join(root, evidenceRel), JSON.stringify({
+      taskId,
+      status: 'success',
+      acIds: ['AC1'],
+      filesChanged: ['impl-00190.cjs'],
+      tests: [{ name: 'focused check', status: 'passed', command: 'node --check impl-00190.cjs', result: 'exit 0' }],
+      summary: '00190 AC4 host-submission fixture'
+    }, null, 2), 'utf8');
+
+    const captureFinish = () => {
+      const captured = [];
+      const originals = { error: console.error, log: console.log, warn: console.warn };
+      const capture = (...args) => { captured.push(args.map(String).join(' ')); };
+      console.error = capture;
+      console.log = capture;
+      console.warn = capture;
+      let code;
+      try {
+        code = sdwRun.cmdTaskFinish({ root, runId: state.runId, taskId, evidencePath: evidenceRel, noWorktrees: true });
+      } finally {
+        console.error = originals.error;
+        console.log = originals.log;
+        console.warn = originals.warn;
+      }
+      return { code, output: captured.join('\n') };
+    };
+
+    const first = captureFinish();
+    assert.equal(first.code, 0, `the host submission is accepted; output=${first.output}`);
+    const afterFirst = stateManager.loadRunState(root, state.runId);
+    const record = afterFirst.steps[4].tasks[taskId];
+    assert.equal(record.status, 'completed', 'the host submission completes the task');
+    assert.ok(record.checkpointTag, 'the host submission creates one checkpoint tag');
+    assert.equal(afterFirst.steps[4].dispatch.activeTaskId, null, 'no task stays dispatched after acceptance');
+    const firstCheckpoint = record.checkpointTag;
+    const firstCompletedAt = record.completedAt;
+
+    const second = captureFinish();
+    assert.notEqual(second.code, 0, 'a second host submission is rejected, not a second acceptance');
+    const afterSecond = stateManager.loadRunState(root, state.runId);
+    const secondRecord = afterSecond.steps[4].tasks[taskId];
+    assert.equal(secondRecord.checkpointTag, firstCheckpoint, 'the single checkpoint tag is unchanged by the rejected retry');
+    assert.equal(secondRecord.completedAt, firstCompletedAt, 'the accepted completion timestamp is unchanged');
+    const completed = Object.values(afterSecond.steps[4].tasks).filter(t => t.status === 'completed');
+    assert.equal(completed.length, 1, 'exactly one task is completed; no double checkpoint');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
diff --git a/tests/sdw_step_artifacts.test.cjs b/tests/sdw_step_artifacts.test.cjs
index 23f3ee6..19ccbae 100644
--- a/tests/sdw_step_artifacts.test.cjs
+++ b/tests/sdw_step_artifacts.test.cjs
@@ -698,10 +698,13 @@ test('00126 US-185 AC4, AC6: end-to-end run keeps run state keys, filenames, evi
       );
 
       const promptText = fs.readFileSync(promptAbs, 'utf8');
-      assert.match(
-        promptText,
-        new RegExp(`task finish --run-id ${runId} --task ${key} --evidence`),
-        `rendered finish command keeps the bare --task value for "${key}"`
+      assert.ok(
+        promptText.includes('the CLI accepts the evidence file and submits the task'),
+        `command-mode prompt names the CLI as submitter for "${key}"`
+      );
+      assert.ok(
+        !promptText.includes(`task finish --run-id ${runId}`),
+        `command-mode prompt carries no runnable worker finish command for "${key}"`
       );
       assert.ok(!promptText.includes(`--task 014-${key}`), 'no spec-number-prefixed --task value is rendered');
     });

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
- Recorded gate: status passed; scope affected; selected suites ; total tests 164; duration 153698 ms.
- Do not rerun the full test suite. You may run affected or targeted suites only.
