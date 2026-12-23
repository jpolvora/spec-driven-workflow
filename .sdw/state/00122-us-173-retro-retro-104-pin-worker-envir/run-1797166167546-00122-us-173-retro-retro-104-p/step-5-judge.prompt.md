# Conformance judge — 00122-us-173-retro-retro-104-pin-worker-envir

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (1)
- AC1: The system shall deliver requirements for remote work item #173: Retro RETRO-104: pin worker environment determinism (Node 22, clean NODE_TEST_CONTEXT, memo PATH) in dispatch prompts

## Code diff (6 file(s), 15282 byte(s))

### Touched files
- skills/sdw-run/references/orchestrator_protocol.md
- skills/sdw-run/scripts/implementation_runner.cjs
- skills/sdw-run/scripts/review_evaluator.cjs
- skills/sdw-run/scripts/score_evaluator.cjs
- skills/sdw-run/scripts/worker_environment.cjs
- tests/sdw_worker_environment.test.cjs

```diff
diff --git a/skills/sdw-run/references/orchestrator_protocol.md b/skills/sdw-run/references/orchestrator_protocol.md
index aa7f2ac..d533269 100644
--- a/skills/sdw-run/references/orchestrator_protocol.md
+++ b/skills/sdw-run/references/orchestrator_protocol.md
@@ -188,12 +188,14 @@ Step 4 turns each DAG task into a dispatched worker. Exactly one task is in flig
 - Worker prompts still forbid git mutation: the orchestrator owns this save, as it owns Step 6.
 
 ### Dispatch Prompt Contract
-Sections in order: `## Task Context`, `## Description`, `## Assigned Acceptance Criteria`, `## Remaining Acceptance Criteria (do not regress)`, `## Target Files`, `## Scope Fence`, `## Dependency Context`, `## Prior Partial Progress`, `## Implementation Rules (sdw-rules)`, `## Test Discipline`, `## Prohibited Actions`, `## Evidence Schema`, `## Report Contract`, `## Finish Command`. Dependency context and prior progress are omitted when empty.
+Sections in order: `## Task Context`, `## Worker Environment Determinism`, `## Description`, `## Assigned Acceptance Criteria`, `## Remaining Acceptance Criteria (do not regress)`, `## Target Files`, `## Scope Fence`, `## Dependency Context`, `## Prior Partial Progress`, `## Implementation Rules (sdw-rules)`, `## Test Discipline`, `## Prohibited Actions`, `## Evidence Schema`, `## Report Contract`, `## Finish Command`. Dependency context and prior progress are omitted when empty.
 
 Every prompt opens its rules section by requiring the worker to load the shared `sdw-rules` skill (installed under `.agents/skills/sdw-rules/` or `skills/sdw-rules/`); the bullets that follow are a summary, never a replacement.
 
 Prohibitions carried by every prompt: no `git commit`/`push`/`branch`/`checkout`/`worktree`/`tag`; no subagent spawning; no edits outside the scope fence; no edits to run state, prompt files, or the specification; no unexecuted test claims; no `status: "success"` while a criterion is unmet.
 
+**Worker environment determinism (RETRO-104, Spec 00122):** every generated worker prompt (task test-author and implementation roles via `renderTaskPrompt`, judge via `buildJudgePrompt`, reviewer via `buildReviewerPrompt`, fixer via `buildFixerPrompt`) carries the shared `## Worker Environment Determinism` block from `worker_environment.cjs`: run commands on the repo-pinned Node 22 by sourcing nvm and running `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present), never the newest installed Node; for nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs; and if `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it. Host briefs must not need to re-inject these three corrections per dispatch, and where the harness supports explicit environment specification, set them deterministically instead of relying on the prompt text.
+
 ### Sequential Worktree Integration
 - Task worktrees are created in `command` mode only; subagent mode records `worktreeSkipReason` and uses the primary tree.
 - In worktree mode, task worktrees branch sequentially from latest primary tree `HEAD`.
diff --git a/skills/sdw-run/scripts/implementation_runner.cjs b/skills/sdw-run/scripts/implementation_runner.cjs
index 5d14a73..23ca640 100644
--- a/skills/sdw-run/scripts/implementation_runner.cjs
+++ b/skills/sdw-run/scripts/implementation_runner.cjs
@@ -5,6 +5,7 @@ const path = require('path');
 const crypto = require('crypto');
 const { spawnSync, execSync } = require('child_process');
 const stateManager = require('./state_manager.cjs');
+const { WORKER_ENVIRONMENT_BLOCK } = require('./worker_environment.cjs');
 
 function normalizePath(p) {
   return p.replace(/\\/g, '/');
@@ -86,6 +87,8 @@ function renderTaskPrompt(options) {
     } catch (e) {}
   }
 
+  prompt += `${WORKER_ENVIRONMENT_BLOCK}\n\n`;
+
   if (refineMode) {
     prompt += `## Second Pass (Refinement) Mode\n`;
     prompt += `This specification is already delivered. Your first job is to close the distance between the specification and the code; simplification comes second.\n`;
diff --git a/skills/sdw-run/scripts/review_evaluator.cjs b/skills/sdw-run/scripts/review_evaluator.cjs
index 5aa96a2..206da1d 100644
--- a/skills/sdw-run/scripts/review_evaluator.cjs
+++ b/skills/sdw-run/scripts/review_evaluator.cjs
@@ -5,6 +5,7 @@ const path = require('path');
 const os = require('os');
 const { followUpRootFlag } = require('./harness_adapters.cjs');
 const { DEFAULT_TEST_PATTERNS, isTestFile } = require('./evidence_validator.cjs');
+const { WORKER_ENVIRONMENT_BLOCK } = require('./worker_environment.cjs');
 
 // Spec 00102 (#132): regression test files added by the fixer for a finding
 // fix are omitted from the fixer envelope targetFiles (derived from finding
@@ -248,6 +249,8 @@ function buildReviewerPrompt(options = {}) {
   if (fenceOpts) {
     lines.push(fenceOpts.fenceText);
   }
+  lines.push(WORKER_ENVIRONMENT_BLOCK);
+  lines.push('');
   lines.push('## Fenced Context & Security Guardrails');
   lines.push('You are an impartial, fresh-context code reviewer. You have no prior conversation turns or implementation transcript.');
   lines.push('- **PROHIBITION:** You are strictly forbidden from modifying, creating, or deleting files in the workspace.');
@@ -528,6 +531,8 @@ function buildFixerPrompt(options = {}) {
   if (fixerFenceOpts) {
     lines.push(fixerFenceOpts.fenceText);
   }
+  lines.push(WORKER_ENVIRONMENT_BLOCK);
+  lines.push('');
   lines.push('## Scope Fence & Target Files');
   lines.push('Your modifications are strictly enclosed by the scope fence below:');
   lines.push('- **Permitted target files:**');
diff --git a/skills/sdw-run/scripts/score_evaluator.cjs b/skills/sdw-run/scripts/score_evaluator.cjs
index 639eab6..24fcabb 100644
--- a/skills/sdw-run/scripts/score_evaluator.cjs
+++ b/skills/sdw-run/scripts/score_evaluator.cjs
@@ -5,6 +5,7 @@ const path = require('path');
 const { execSync, spawnSync } = require('child_process');
 const { parseAcceptanceCriteria } = require('./dag_planner.cjs');
 const { followUpRootFlag } = require('./harness_adapters.cjs');
+const { WORKER_ENVIRONMENT_BLOCK } = require('./worker_environment.cjs');
 
 const CRITICITY_LEVELS = ['permissive', 'strict', 'perfectionist'];
 const DEFAULT_CRITICITY = 'strict';
@@ -318,6 +319,8 @@ function buildJudgePrompt(options) {
   if (fenceOpts) {
     lines.push(fenceOpts.fenceText);
   }
+  lines.push(WORKER_ENVIRONMENT_BLOCK);
+  lines.push('');
   lines.push(`## Criticity: ${criticityLevel}`);
   lines.push(CRITICITY_RUBRIC[criticityLevel]);
   lines.push('');
diff --git a/skills/sdw-run/scripts/worker_environment.cjs b/skills/sdw-run/scripts/worker_environment.cjs
new file mode 100644
index 0000000..35ce255
--- /dev/null
+++ b/skills/sdw-run/scripts/worker_environment.cjs
@@ -0,0 +1,18 @@
+'use strict';
+
+// Spec 00122 (issue #173, RETRO-104): shared worker-environment determinism
+// block carried by every generated worker prompt (task test-author and
+// implementation roles, judge, reviewer, fixer), so host briefs no longer
+// re-inject the same three environment corrections per dispatch. One
+// deterministic block renderer, mirroring the sandbox fence in sandbox.cjs;
+// protocol counterpart: orchestrator_protocol.md Step 4 dispatch section.
+const WORKER_ENVIRONMENT_BLOCK = [
+  '## Worker Environment Determinism',
+  '- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.',
+  '- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.',
+  '- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.'
+].join('\n');
+
+module.exports = {
+  WORKER_ENVIRONMENT_BLOCK
+};
diff --git a/tests/sdw_worker_environment.test.cjs b/tests/sdw_worker_environment.test.cjs
new file mode 100644
index 0000000..911db02
--- /dev/null
+++ b/tests/sdw_worker_environment.test.cjs
@@ -0,0 +1,155 @@
+'use strict';
+
+// Spec 00122 AC1 (issue #173, RETRO-104): every generated worker prompt must
+// carry the worker-environment determinism contract explicitly, so host
+// briefs no longer re-inject it per dispatch:
+//   1. repo-pinned Node 22 via .nvmrc/nvm (never the newest installed Node),
+//   2. inherited NODE_TEST_CONTEXT stripped for nested test invocations,
+//   3. `memo` absence treated as a recorded skip, never a silent one.
+// Producers named by the spec: implementation_runner.cjs (task/test/impl
+// prompts) and its siblings score_evaluator.cjs (judge) and
+// review_evaluator.cjs (reviewer/fixer), plus orchestrator_protocol.md
+// Step 4. Assertions use proximity windows around each anchor token so the
+// three clauses must co-locate in one environment block, not merely appear
+// as unrelated mentions anywhere in the prompt.
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const fs = require('fs');
+const path = require('path');
+const os = require('os');
+
+const implementationRunner = require('../skills/sdw-run/scripts/implementation_runner.cjs');
+const scoreEvaluator = require('../skills/sdw-run/scripts/score_evaluator.cjs');
+const reviewEvaluator = require('../skills/sdw-run/scripts/review_evaluator.cjs');
+
+const REPO_ROOT = path.join(__dirname, '..');
+
+function windowsAround(text, anchorRe, before = 600, after = 900) {
+  const re = new RegExp(anchorRe.source, anchorRe.flags.includes('g') ? anchorRe.flags : `${anchorRe.flags}g`);
+  const windows = [];
+  let match;
+  while ((match = re.exec(text)) !== null) {
+    const start = Math.max(0, match.index - before);
+    const end = Math.min(text.length, match.index + match[0].length + after);
+    windows.push(text.slice(start, end));
+    if (match[0].length === 0) re.lastIndex += 1;
+  }
+  return windows;
+}
+
+function assertEnvironmentBlock(prompt, label) {
+  assert.equal(typeof prompt, 'string', `${label}: prompt must be a string`);
+  assert.ok(prompt.length > 0, `${label}: prompt must not be empty`);
+
+  const nodeWindows = windowsAround(prompt, /\.nvmrc/);
+  assert.ok(nodeWindows.length > 0, `${label}: prompt must name .nvmrc pinning`);
+  assert.ok(
+    nodeWindows.some((w) => /Node\s*22\b/.test(w) && /(nvm\s+use|NVM_DIR|nvm\.sh)/.test(w)),
+    `${label}: environment block must pin Node 22 via .nvmrc/nvm (nvm use), not the newest installed Node`
+  );
+
+  const contextWindows = windowsAround(prompt, /NODE_TEST_CONTEXT/);
+  assert.ok(contextWindows.length > 0, `${label}: prompt must mention NODE_TEST_CONTEXT`);
+  assert.ok(
+    contextWindows.some((w) => /nested/i.test(w) && /(unset|strip|delete|remove|clear|clean|not\s+(set|present|inherited))/i.test(w)),
+    `${label}: environment block must require stripping inherited NODE_TEST_CONTEXT for nested test invocations`
+  );
+
+  const memoWindows = windowsAround(prompt, /\bmemo\b/gi);
+  assert.ok(memoWindows.length > 0, `${label}: prompt must mention memo`);
+  assert.ok(
+    memoWindows.some((w) => /skip/i.test(w)
+      && /(record|report|log)/i.test(w)
+      && /(absent|absence|missing|unavailable|not\s+(found|on\s+PATH|available|present))/i.test(w)),
+    `${label}: environment block must treat memo absence as a recorded skip (exact fallback), never a silent skip`
+  );
+}
+
+// Neutral assigned-AC text: contains none of the tokens asserted above, so
+// matches can only come from the generated environment block.
+function renderTaskPrompt(role) {
+  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-worker-env-'));
+  try {
+    const task = {
+      id: role === 'test_author' ? 'task-1-test' : 'task-1-impl',
+      role,
+      title: role === 'test_author' ? 'Author Tests' : 'Implement fixture',
+      description: 'Work on the fixture.',
+      coveredAcs: ['AC1'],
+      dependencies: [],
+      targetFiles: role === 'test_author' ? ['tests/fixture.test.cjs'] : ['skills/example/fixture.cjs']
+    };
+    const rendered = implementationRunner.renderTaskPrompt({
+      targetRoot: tmpDir,
+      specSlug: '00122-worker-env-fixture',
+      specPath: path.join(tmpDir, '.sdw', 'specs', '00122-worker-env-fixture.md'),
+      runId: 'run-worker-env',
+      task,
+      specAcs: [{ id: 'AC1', text: 'The system shall persist a record.' }]
+    });
+    return fs.readFileSync(rendered.promptFileAbs, 'utf8');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+}
+
+test('AC1: test-author task prompt carries the worker environment block (Node 22, clean NODE_TEST_CONTEXT, recorded memo skip)', () => {
+  assertEnvironmentBlock(renderTaskPrompt('test_author'), 'test-author task prompt');
+});
+
+test('AC1: implementation task prompt carries the worker environment block (Node 22, clean NODE_TEST_CONTEXT, recorded memo skip)', () => {
+  assertEnvironmentBlock(renderTaskPrompt('implementation'), 'implementation task prompt');
+});
+
+test('AC1: judge prompt carries the worker environment block (Node 22, clean NODE_TEST_CONTEXT, recorded memo skip)', () => {
+  const bundle = scoreEvaluator.buildJudgePrompt({
+    slug: 'worker-env-fixture',
+    acs: [{ id: 'AC1', text: 'The system shall persist a record.' }],
+    diff: { files: [], bytes: 0, truncated: false, text: '' }
+  });
+  assertEnvironmentBlock(bundle.prompt, 'judge prompt');
+});
+
+test('AC1: reviewer prompt carries the worker environment block (Node 22, clean NODE_TEST_CONTEXT, recorded memo skip)', () => {
+  const prompt = reviewEvaluator.buildReviewerPrompt({
+    slug: 'worker-env-fixture',
+    runId: 'run-worker-env',
+    diff: { files: [], bytes: 0, text: '' },
+    touchedFiles: [],
+    acs: [{ id: 'AC1', text: 'The system shall persist a record.' }],
+    iteration: 1
+  });
+  assertEnvironmentBlock(prompt, 'reviewer prompt');
+});
+
+test('AC1: fixer prompt carries the worker environment block (Node 22, clean NODE_TEST_CONTEXT, recorded memo skip)', () => {
+  const prompt = reviewEvaluator.buildFixerPrompt({
+    slug: 'worker-env-fixture',
+    runId: 'run-worker-env',
+    iteration: 1,
+    findings: [{
+      id: 'CR-001',
+      defectClass: 'fixture-defect',
+      severity: 'warning',
+      file: 'skills/example/fixture.cjs',
+      line: 1,
+      evidence: 'fixture evidence'
+    }],
+    targetFiles: ['skills/example/fixture.cjs']
+  });
+  assertEnvironmentBlock(prompt, 'fixer prompt');
+});
+
+test('AC1: orchestrator protocol Step 4 section states the worker environment contract', () => {
+  const protocol = fs.readFileSync(
+    path.join(REPO_ROOT, 'skills/sdw-run/references/orchestrator_protocol.md'),
+    'utf8'
+  );
+  const start = protocol.indexOf('## 6. Sequential Subagent Dispatch');
+  assert.ok(start !== -1, 'orchestrator_protocol.md must keep the Step 4 dispatch section');
+  const end = protocol.indexOf('## 7.', start);
+  assert.ok(end !== -1, 'orchestrator_protocol.md must keep the section after Step 4 dispatch');
+  const step4 = protocol.slice(start, end);
+  assertEnvironmentBlock(step4, 'orchestrator_protocol.md Step 4 section');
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
