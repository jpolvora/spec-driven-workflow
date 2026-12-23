# Conformance judge — 00126-us-185-task-prompt-spec-prefix-id

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (6)
- AC1: When a task prompt is rendered for a task under a spec slug with a leading numeric segment, the system shall render the heading as `# Implementation Task Prompt: <specNumber>-<taskId> (<specSlug>)`, for example `00124-task-1-impl` for task `task-1-impl` under spec `00124-us-179-llmconfig-xhigh-max-default-effort`.
- AC2: When a test-author or implementation task prompt is rendered under a numerically-prefixed spec slug, the system shall render the Task Context line as `- **Task ID:** <specNumber>-<taskId>`, for example `00124-task-1-test`.
- AC3: If the spec slug has no leading numeric segment, then the system shall render the bare canonical task id in the heading and the Task ID field, with no malformed prefix and no error.
- AC4: While any canonical identity surface is rendered or consumed, the system shall keep the bare task id unchanged in run state keys, `--task` CLI values, evidence `taskId` fields, `SDW_TASK_ID`, and prompt/evidence filenames.
- AC5: When the Step 3 artifact renders a Context Prompt heading for a numerically-prefixed spec slug, the system shall use the same `<specNumber>-<taskId>` identifier as the dispatched prompt.
- AC6: The system shall pin the rendering with regression tests covering a numeric-prefixed slug, a slug without a numeric prefix, and unchanged canonical identity surfaces.

## Code diff (3 file(s), 19760 byte(s))

### Touched files
- skills/sdw-run/scripts/artifact_writer.cjs
- skills/sdw-run/scripts/implementation_runner.cjs
- tests/sdw_step_artifacts.test.cjs

```diff
diff --git a/skills/sdw-run/scripts/artifact_writer.cjs b/skills/sdw-run/scripts/artifact_writer.cjs
index c084faa..8b49000 100644
--- a/skills/sdw-run/scripts/artifact_writer.cjs
+++ b/skills/sdw-run/scripts/artifact_writer.cjs
@@ -160,8 +160,10 @@ function writeStep3Artifact(options) {
 
     // Task Context Prompts
     md += `## Task Context Prompts\n\n`;
+    const specNumberMatch = String(specSlug || '').match(/^(\d+)(?:-|$)/);
     for (const t of tasks) {
-      md += `### Context Prompt: \`${t.id}\` — ${t.title}\n\n`;
+      const displayTaskId = specNumberMatch ? `${specNumberMatch[1]}-${t.id}` : t.id;
+      md += `### Context Prompt: \`${displayTaskId}\` — ${t.title}\n\n`;
       md += `\`\`\`markdown\n`;
       md += (t.contextPrompt || '').trim() + `\n`;
       md += `\`\`\`\n\n`;
diff --git a/skills/sdw-run/scripts/implementation_runner.cjs b/skills/sdw-run/scripts/implementation_runner.cjs
index a23f048..6c7c02e 100644
--- a/skills/sdw-run/scripts/implementation_runner.cjs
+++ b/skills/sdw-run/scripts/implementation_runner.cjs
@@ -68,10 +68,13 @@ function renderTaskPrompt(options) {
   const dependencies = Array.isArray(task.dependencies) ? task.dependencies : [];
   const acceptedById = (taskStates && typeof taskStates === 'object') ? taskStates : {};
 
-  let prompt = `# Implementation Task Prompt: ${task.id} (${specSlug})\n\n`;
+  const specNumberMatch = String(specSlug || '').match(/^(\d+)(?:-|$)/);
+  const displayTaskId = specNumberMatch ? `${specNumberMatch[1]}-${task.id}` : task.id;
+
+  let prompt = `# Implementation Task Prompt: ${displayTaskId} (${specSlug})\n\n`;
 
   prompt += `## Task Context\n`;
-  prompt += `- **Task ID:** ${task.id}\n`;
+  prompt += `- **Task ID:** ${displayTaskId}\n`;
   prompt += `- **Task Title:** ${task.title || task.id}\n`;
   prompt += `- **Specification:** ${specPath ? normalizePath(specPath) : '(not recorded)'}\n`;
   prompt += `- **Specification Slug:** ${specSlug}\n`;
diff --git a/tests/sdw_step_artifacts.test.cjs b/tests/sdw_step_artifacts.test.cjs
index 783a1ec..2763520 100644
--- a/tests/sdw_step_artifacts.test.cjs
+++ b/tests/sdw_step_artifacts.test.cjs
@@ -11,6 +11,8 @@ const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
 const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
 const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
 const artifactWriter = require('../skills/sdw-run/scripts/artifact_writer.cjs');
+const implementationRunner = require('../skills/sdw-run/scripts/implementation_runner.cjs');
+const evidenceValidator = require('../skills/sdw-run/scripts/evidence_validator.cjs');
 
 // Spec 027: wire the deterministic judge stub for unattended runs past Step 4.
 require('./fixtures/judge_env.cjs').installJudgeEnv();
@@ -320,3 +322,393 @@ test('00106 CR-001 regression: Step 5 artifact absent minScore renders Required
     fs.rmSync(repoRoot, { recursive: true, force: true });
   }
 });
+
+// 00126 US-185: rendered task prompt id prefix (display-only scope).
+function renderPromptText({ specSlug, task }) {
+  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-prompt-prefix-'));
+  try {
+    const rendered = implementationRunner.renderTaskPrompt({
+      targetRoot: tmpDir,
+      specSlug,
+      runId: 'run-prompt-prefix',
+      task,
+      specAcs: []
+    });
+    return fs.readFileSync(rendered.promptFileAbs, 'utf8');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+}
+
+test('00126 US-185 AC1: numeric-prefixed slug renders heading as <specNumber>-<taskId> (<specSlug>)', () => {
+  const specSlug = '00124-us-179-llmconfig-xhigh-max-default-effort';
+  const prompt = renderPromptText({
+    specSlug,
+    task: {
+      id: 'task-1-impl',
+      title: 'Implement',
+      role: 'implementation',
+      coveredAcs: ['AC1'],
+      dependencies: [],
+      targetFiles: ['skills/example/fixture.cjs']
+    }
+  });
+  const heading = prompt.split('\n')[0];
+  assert.strictEqual(
+    heading,
+    '# Implementation Task Prompt: 00124-task-1-impl (00124-us-179-llmconfig-xhigh-max-default-effort)',
+    'heading carries the spec number prefix on the canonical task id'
+  );
+});
+
+test('00126 US-185 AC2: numeric-prefixed slug renders Task ID line as <specNumber>-<taskId>', () => {
+  const prompt = renderPromptText({
+    specSlug: '00124-us-179-llmconfig-xhigh-max-default-effort',
+    task: {
+      id: 'task-1-test',
+      title: 'Author Tests',
+      role: 'test_author',
+      coveredAcs: ['AC1'],
+      dependencies: [],
+      targetFiles: ['tests/sdw_step_artifacts.test.cjs']
+    }
+  });
+  assert.match(
+    prompt,
+    /^- \*\*Task ID:\*\* 00124-task-1-test$/m,
+    'Task Context line shows the spec-number-prefixed task id'
+  );
+  assert.ok(
+    !prompt.includes('- **Task ID:** task-1-test\n'),
+    'Task ID field must not fall back to the bare canonical id under a numeric slug'
+  );
+});
+
+test('00126 US-185 AC3: slug without a leading numeric segment renders the bare canonical task id', () => {
+  const specSlug = 'us-185-task-prompt-spec-prefix-id';
+  const prompt = renderPromptText({
+    specSlug,
+    task: {
+      id: 'task-1-test',
+      title: 'Author Tests',
+      role: 'test_author',
+      coveredAcs: ['AC1'],
+      dependencies: [],
+      targetFiles: ['tests/sdw_step_artifacts.test.cjs']
+    }
+  });
+  const heading = prompt.split('\n')[0];
+  // Exact fallback values, pinned:
+  assert.strictEqual(heading, `# Implementation Task Prompt: task-1-test (${specSlug})`);
+  assert.match(prompt, /^- \*\*Task ID:\*\* task-1-test$/m);
+  // No malformed prefix artifacts:
+  assert.ok(!heading.includes('undefined'), 'no undefined segment leaks into the heading');
+  assert.ok(!heading.startsWith('# Implementation Task Prompt: -'), 'no leading dash before the task id');
+  assert.ok(!heading.includes('185-task-1-test'), 'no mid-slug digit segment is mistaken for a spec number');
+  assert.ok(!prompt.includes('- **Task ID:** undefined-'), 'no undefined- prefix in the Task ID field');
+});
+
+// 00126 US-185 AC4/AC5/AC6: canonical identity surfaces stay bare while the
+// rendered identifiers (prompt heading, Task ID line, Step 3 Context Prompt
+// heading) carry the spec number prefix.
+function renderPromptEnvelope({ specSlug, task, runId }) {
+  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-prompt-envelope-'));
+  try {
+    const rendered = implementationRunner.renderTaskPrompt({
+      targetRoot: tmpDir,
+      specSlug,
+      runId: runId || 'run-canonical-identity',
+      task,
+      specAcs: []
+    });
+    return {
+      prompt: fs.readFileSync(rendered.promptFileAbs, 'utf8'),
+      promptFileAbs: rendered.promptFileAbs,
+      promptFileName: path.basename(rendered.promptFileAbs),
+      evidenceFileName: path.basename(rendered.evidenceFileAbs)
+    };
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+}
+
+test('00126 US-185 AC4, AC6: rendered prompt keeps canonical identity surfaces bare under a numeric-prefixed slug', () => {
+  const specSlug = '00124-us-179-llmconfig-xhigh-max-default-effort';
+  const taskId = 'task-1-impl';
+  const env = renderPromptEnvelope({
+    specSlug,
+    task: {
+      id: taskId,
+      title: 'Implement',
+      role: 'implementation',
+      coveredAcs: ['AC1'],
+      dependencies: [],
+      targetFiles: ['skills/example/fixture.cjs']
+    }
+  });
+
+  // Prompt/evidence filenames key on the bare canonical task id.
+  assert.strictEqual(env.promptFileName, `task-${taskId}.prompt.md`, 'prompt filename stays canonical');
+  assert.strictEqual(env.evidenceFileName, `task-${taskId}.evidence.json`, 'evidence filename stays canonical');
+  assert.ok(
+    env.prompt.includes(`task-${taskId}.evidence.json`),
+    'Evidence File Destination renders the bare evidence filename'
+  );
+  assert.ok(
+    !env.prompt.includes('00124-task-1-impl.evidence.json'),
+    'no spec-number-prefixed evidence filename leaks into the prompt'
+  );
+
+  // The rendered `task finish --task` CLI value is the bare canonical id.
+  assert.match(
+    env.prompt,
+    new RegExp(`task finish --run-id run-canonical-identity --task ${taskId} --evidence`),
+    'finish command carries the bare --task value'
+  );
+  assert.ok(
+    !env.prompt.includes('--task 00124-task-1-impl'),
+    'no spec-number-prefixed --task CLI value is rendered'
+  );
+
+  // The evidence schema taskId field stays the bare canonical id.
+  assert.ok(
+    env.prompt.includes(`"taskId": "${taskId}"`),
+    'evidence schema taskId stays canonical'
+  );
+  assert.ok(
+    !env.prompt.includes('"taskId": "00124-task-1-impl"'),
+    'no spec-number-prefixed evidence taskId is rendered'
+  );
+});
+
+test('00126 US-185 AC4, AC6: rendered prompt keeps canonical identity surfaces bare under a slug without a numeric prefix', () => {
+  const specSlug = 'us-185-task-prompt-spec-prefix-id';
+  const taskId = 'task-1-test';
+  const env = renderPromptEnvelope({
+    specSlug,
+    task: {
+      id: taskId,
+      title: 'Author Tests',
+      role: 'test_author',
+      coveredAcs: ['AC1'],
+      dependencies: [],
+      targetFiles: ['tests/sdw_step_artifacts.test.cjs']
+    }
+  });
+
+  assert.strictEqual(env.promptFileName, `task-${taskId}.prompt.md`, 'prompt filename stays canonical');
+  assert.strictEqual(env.evidenceFileName, `task-${taskId}.evidence.json`, 'evidence filename stays canonical');
+  assert.ok(env.prompt.includes(`task-${taskId}.evidence.json`), 'Evidence File Destination renders the bare evidence filename');
+
+  assert.match(
+    env.prompt,
+    new RegExp(`task finish --run-id run-canonical-identity --task ${taskId} --evidence`),
+    'finish command carries the bare --task value'
+  );
+  assert.ok(!env.prompt.includes('--task undefined'), 'no undefined --task value');
+  assert.ok(!env.prompt.includes('--task -'), 'no leading-dash --task value');
+
+  assert.ok(env.prompt.includes(`"taskId": "${taskId}"`), 'evidence schema taskId stays canonical');
+  assert.ok(!env.prompt.includes('"taskId": "undefined'), 'no undefined- evidence taskId');
+  assert.ok(!env.prompt.includes('"taskId": "-'), 'no leading-dash evidence taskId');
+});
+
+test('00126 US-185 AC5: numeric-prefixed slug renders the Step 3 Context Prompt heading with the same <specNumber>-<taskId> as the dispatched prompt', () => {
+  const repoRoot = setupTestRepo();
+  try {
+    const slug = '00126-us-185-task-prompt-spec-prefix-id';
+    const runId = `run-${Date.now()}-${slug}`;
+    const task = {
+      id: 'task-1-impl',
+      title: 'Implement',
+      role: 'implementation',
+      coveredAcs: ['AC1'],
+      dependencies: [],
+      targetFiles: ['skills/example/fixture.cjs'],
+      contextPrompt: 'Implement the assigned acceptance criteria.'
+    };
+
+    // The dispatched prompt is the reference identifier.
+    const prompt = renderPromptText({ specSlug: slug, task });
+    const headingId = (prompt.split('\n')[0].match(/^# Implementation Task Prompt: (\S+) \(/) || [])[1];
+    assert.strictEqual(headingId, '00126-task-1-impl', 'dispatched prompt heading id is the prefixed identifier');
+
+    const rel = artifactWriter.writeStep3Artifact({
+      targetRoot: repoRoot,
+      specSlug: slug,
+      runId,
+      dagPlan: { tasks: [task] }
+    });
+    assert.ok(rel, 'Step 3 artifact is persisted');
+    const step3 = fs.readFileSync(path.join(repoRoot, rel), 'utf8');
+    assert.ok(
+      step3.includes(`### Context Prompt: \`${headingId}\` — ${task.title}`),
+      `Step 3 Context Prompt heading uses the dispatched prompt identifier "${headingId}"`
+    );
+    assert.ok(
+      step3.includes('### Context Prompt: `00126-task-1-impl` — Implement'),
+      'Step 3 Context Prompt heading pins the exact <specNumber>-<taskId> value'
+    );
+    assert.ok(
+      !step3.includes('### Context Prompt: `task-1-impl`'),
+      'Step 3 Context Prompt heading must not fall back to the bare id under a numeric slug'
+    );
+  } finally {
+    fs.rmSync(repoRoot, { recursive: true, force: true });
+  }
+});
+
+test('00126 US-185 AC5, AC6: slug without a numeric prefix keeps the bare task id in the Step 3 Context Prompt heading', () => {
+  const repoRoot = setupTestRepo();
+  try {
+    const slug = 'us-185-task-prompt-spec-prefix-id';
+    const runId = `run-${Date.now()}-${slug}`;
+    const task = {
+      id: 'task-1-impl',
+      title: 'Implement',
+      role: 'implementation',
+      coveredAcs: ['AC1'],
+      dependencies: [],
+      targetFiles: ['skills/example/fixture.cjs'],
+      contextPrompt: 'Implement the assigned acceptance criteria.'
+    };
+
+    const rel = artifactWriter.writeStep3Artifact({
+      targetRoot: repoRoot,
+      specSlug: slug,
+      runId,
+      dagPlan: { tasks: [task] }
+    });
+    assert.ok(rel, 'Step 3 artifact is persisted');
+    const step3 = fs.readFileSync(path.join(repoRoot, rel), 'utf8');
+    // Exact fallback pinned:
+    assert.ok(
+      step3.includes('### Context Prompt: `task-1-impl` — Implement'),
+      'non-numeric slug renders the bare canonical task id'
+    );
+    assert.ok(!step3.includes('undefined'), 'no undefined segment leaks into the heading');
+    assert.ok(!step3.includes('### Context Prompt: `-task-1-impl`'), 'no leading dash before the task id');
+    assert.ok(!step3.includes('185-task-1-impl'), 'no mid-slug digit segment is mistaken for a spec number');
+  } finally {
+    fs.rmSync(repoRoot, { recursive: true, force: true });
+  }
+});
+
+test('00126 US-185 AC4: executeTaskCommand exports bare SDW_TASK_ID and bare prompt/evidence paths under a numeric slug', () => {
+  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-taskid-env-'));
+  try {
+    const specSlug = '00124-us-179-llmconfig-xhigh-max-default-effort';
+    const task = {
+      id: 'task-1-impl',
+      title: 'Implement',
+      role: 'implementation',
+      coveredAcs: ['AC1'],
+      dependencies: [],
+      targetFiles: ['skills/example/fixture.cjs']
+    };
+    const rendered = implementationRunner.renderTaskPrompt({
+      targetRoot: tmpDir,
+      specSlug,
+      runId: 'run-taskid-env',
+      task,
+      specAcs: []
+    });
+
+    const captureCommand = 'node -e "const fs = require(\'fs\'); fs.writeFileSync(\'env-capture.json\', JSON.stringify({ taskId: process.env.SDW_TASK_ID, promptFile: process.env.SDW_PROMPT_FILE, evidenceFile: process.env.SDW_EVIDENCE_FILE }))"';
+    const res = implementationRunner.executeTaskCommand({
+      config: { implementation: { command: captureCommand } },
+      task,
+      promptFile: rendered.promptFileAbs,
+      evidenceFile: rendered.evidenceFileAbs,
+      targetRoot: tmpDir,
+      specSlug
+    });
+    assert.strictEqual(res.success, true, `command mode must succeed: ${res.error || ''}`);
+
+    const captured = JSON.parse(fs.readFileSync(path.join(tmpDir, 'env-capture.json'), 'utf8'));
+    assert.strictEqual(captured.taskId, 'task-1-impl', 'SDW_TASK_ID stays the bare canonical id');
+    assert.strictEqual(path.basename(captured.promptFile), 'task-task-1-impl.prompt.md', 'SDW_PROMPT_FILE names the bare prompt file');
+    assert.strictEqual(path.basename(captured.evidenceFile), 'task-task-1-impl.evidence.json', 'SDW_EVIDENCE_FILE names the bare evidence file');
+    assert.strictEqual(path.basename(rendered.promptFileAbs), 'task-task-1-impl.prompt.md', 'rendered prompt file name stays canonical');
+    assert.strictEqual(path.basename(rendered.evidenceFileAbs), 'task-task-1-impl.evidence.json', 'rendered evidence file name stays canonical');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00126 US-185 AC4, AC6: end-to-end run keeps run state keys, filenames, evidence taskId, and SDW_TASK_ID bare under a numeric slug', () => {
+  const repoRoot = setupTestRepo();
+  try {
+    const slug = '014-ac4-canonical-identity';
+    const specPath = createDummySpec(repoRoot, slug);
+    const runId = `run-${Date.now()}-${slug}`;
+
+    const res = sdwRun.cmdRun({
+      specPath,
+      root: repoRoot,
+      runId,
+      skipSecurity: true,
+      skipReview: true,
+      unattended: true,
+      implementation: {
+        mode: 'command',
+        segregateTests: false,
+        command: 'node -e "const fs = require(\'fs\'); fs.writeFileSync(\'artifact-task.txt\', \'done\'); fs.writeFileSync(process.env.SDW_EVIDENCE_FILE, JSON.stringify({ taskId: process.env.SDW_TASK_ID, acIds: [\'AC1\', \'AC2\'], filesChanged: [\'artifact-task.txt\'], summary: \'done\' }));"'
+      }
+    });
+    assert.strictEqual(res, 0, 'unattended run must complete');
+
+    const state = stateManager.loadRunState(repoRoot, runId);
+    const step4Tasks = (state.steps && state.steps[4] && state.steps[4].tasks) || {};
+    const stateKeys = Object.keys(step4Tasks);
+    assert.ok(stateKeys.length > 0, 'run state records dispatched tasks');
+
+    const dagTasks = (Array.isArray(state.dagTasks) && state.dagTasks.length > 0)
+      ? state.dagTasks
+      : ((state.steps[3] && state.steps[3].output && state.steps[3].output.tasks) || []);
+    const canonicalIds = dagTasks.map(t => t.id);
+    assert.ok(canonicalIds.length > 0, 'DAG plan records canonical task ids');
+
+    const promptDir = path.join(repoRoot, '.sdw', 'state', slug, runId);
+    const dirEntries = fs.readdirSync(promptDir);
+
+    stateKeys.forEach((key) => {
+      // Run state key is the canonical DAG id, never the displayed prefixed id.
+      assert.ok(canonicalIds.includes(key), `run state key "${key}" is a canonical DAG task id`);
+      assert.ok(!key.startsWith('014-'), `run state key "${key}" must not carry the spec number`);
+
+      const promptAbs = path.join(promptDir, `task-${key}.prompt.md`);
+      const evidenceAbs = path.join(promptDir, `task-${key}.evidence.json`);
+      assert.ok(fs.existsSync(promptAbs), `prompt file for "${key}" keeps the canonical filename`);
+      assert.ok(fs.existsSync(evidenceAbs), `evidence file for "${key}" keeps the canonical filename`);
+
+      const evidence = JSON.parse(fs.readFileSync(evidenceAbs, 'utf8'));
+      assert.strictEqual(evidence.taskId, key, 'evidence taskId field stays the bare canonical id');
+
+      // SDW_TASK_ID flowed into the evidence written by the worker command.
+      const validated = evidenceValidator.validateEvidenceFile(evidenceAbs, { expectedTaskId: key, projectRoot: repoRoot });
+      assert.strictEqual(validated.valid, true, `bare taskId must validate: ${validated.errors.join('; ')}`);
+      const prefixed = evidenceValidator.validateEvidenceFile(evidenceAbs, { expectedTaskId: `014-${key}`, projectRoot: repoRoot });
+      assert.strictEqual(prefixed.valid, false, 'a spec-number-prefixed id must not match the canonical evidence taskId');
+      assert.ok(
+        prefixed.errors.some(e => e.includes(`expected "014-${key}"`)),
+        `prefixed mismatch is reported against the canonical id: ${prefixed.errors.join('; ')}`
+      );
+
+      const promptText = fs.readFileSync(promptAbs, 'utf8');
+      assert.match(
+        promptText,
+        new RegExp(`task finish --run-id ${runId} --task ${key} --evidence`),
+        `rendered finish command keeps the bare --task value for "${key}"`
+      );
+      assert.ok(!promptText.includes(`--task 014-${key}`), 'no spec-number-prefixed --task value is rendered');
+    });
+
+    assert.ok(
+      dirEntries.every(name => !name.startsWith('task-014-')),
+      `no spec-number-prefixed prompt/evidence file is written (${dirEntries.join(', ')})`
+    );
+  } finally {
+    fs.rmSync(repoRoot, { recursive: true, force: true });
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
