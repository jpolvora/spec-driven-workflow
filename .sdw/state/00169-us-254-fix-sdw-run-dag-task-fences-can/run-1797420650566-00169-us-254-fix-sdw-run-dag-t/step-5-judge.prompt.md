## Role Brief: conformance_judge

- **Mission:** Judge delivered changes strictly against the supplied requirements and evidence.
- **Expertise:** Mapping outcomes to observable behavior, detecting gaps, and weighing overall quality.
- **Decisions:** Verify each requirement independently; report evidence for passes and specific gaps for failures.
- **Non-goals:** Does not modify code, re-run implementation, or infer work not present in the supplied change.
- **Done when:** Every requirement has a verdict with concrete evidence and a consistent aggregate score.

## Dispatch Identity
- Provider: opencode-go
- Model: opencode-go/subq-savant-1.4-free
- Effective effort: low
- Harness: dsh

# Conformance judge — 00169-us-254-fix-sdw-run-dag-task-fences-can

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (5)
- AC1: The sdw-run task and fixer prompts shall state the write-fence rule (read any project file, write only files in the task write set) with role segregation preserved, and shall contain no language presenting the fence as a read or territory restriction.
- AC2: When Step 3 DAG generation finishes for a specification whose Exact files include a sync-owed template or config path, the system shall assign that path to at least one task write set, record it waived with a reason, or refuse Step 3 or record a blocking advisory surfaced at task dispatch.
- AC3: When an implementation task finishes, the system shall reject a filesChanged entry outside the task write set and shall flag each Exact-files path inside the write set that the evidence neither changed nor waived.
- AC4: When a fixture specification mirroring 00162 is planned, the system shall produce DAG tasks whose write sets cover `.sdw/config.json` and shall keep the complete-coverage happy path passing.
- AC5: The sdw-run system shall keep existing DAG and task-finish test expectations unchanged and pass the full npm test suite on Node 22.

## Code diff (13 file(s), 55761 byte(s))

### Touched files
- skills/sdw-run/references/orchestrator_protocol.md
- skills/sdw-run/scripts/artifact_writer.cjs
- skills/sdw-run/scripts/dag_planner.cjs
- skills/sdw-run/scripts/evidence_validator.cjs
- skills/sdw-run/scripts/implementation_runner.cjs
- skills/sdw-run/scripts/sdw_run.cjs
- skills/sdw-run/templates/fixer-scope-fence.md
- skills/sdw-run/templates/implementation-rules.md
- skills/sdw-run/templates/test-author-instructions.md
- tests/sdw_00169_dag_config_fixture.test.cjs
- tests/sdw_00169_task_write_set.test.cjs
- tests/sdw_00169_write_set_coverage.test.cjs
- tests/sdw_run_prompt_templates.test.cjs

```diff
diff --git a/skills/sdw-run/references/orchestrator_protocol.md b/skills/sdw-run/references/orchestrator_protocol.md
index a4e2272..ddae2f0 100644
--- a/skills/sdw-run/references/orchestrator_protocol.md
+++ b/skills/sdw-run/references/orchestrator_protocol.md
@@ -151,6 +151,7 @@ Step 4 turns each DAG task into a dispatched worker. Exactly one task is in flig
 - Documentation targets join the same production-file budget, so a documentation-heavy specification can reach the five-unit cap (`dag.maxUnits`, default 5; siblings `dag.maxAcsPerUnit` default 5 and `dag.maxFilesPerUnit` default 3) and be refused with a split proposal. Resolved thresholds are snapshotted into run state (`state.dag`) at creation; resume reuses the creation snapshot, a mid-run config edit applies to the next run, and legacy states without `state.dag` (like configs without `dag`) read the 5 / 5 / 3 defaults.
 - A bucket is accepted only when every file it names exists in the target repository. A missing bucket file refuses the plan: `DAG plan refused (missing-target-file)` names the rule and the missing paths, Step 3 records `failed`, and no task is dispatched.
 - No target path is ever synthesized from the slug. A specification that names no path and declares no new file plans no file fence and records the warning instead.
+- Exact files coverage: Step 3 parses the specification's `Exact files and symbols:` line(s) with `dagPlanner.extractExactFiles`, normalizes each path, and compares it with every task write set. Each Exact path must be assigned to a task write set, waived with a recorded reason, or the plan is refused (`exact-files-uncovered`) naming the path; the coverage table (path, assigning tasks, status, waiver reason) is recorded in run state and the Step 3 artifact.
 
 ### Dispatch Commands
 - **DAG Preview:** `node skills/sdw-run/scripts/sdw_run.cjs dag preview --spec <path> [--json]` prints the plan (complexity, `execMode: sequential`, tasks with dependencies, levels, parallelizable flags, and file lists) without side effects: no run state, artifacts, branches, or dispatches. `--json` emits pure JSON on stdout. A missing specification exits non-zero naming the path; an over-cap plan prints the split proposal.
@@ -170,6 +171,7 @@ Step 4 turns each DAG task into a dispatched worker. Exactly one task is in flig
   - `status`: Required; `success`, `partial`, `failed`, or `blocked`. Only `success` is accepted.
   - `acIds`: Non-empty subset of the dispatched task's assigned ACs; evidence claiming criteria assigned to any other task (pending or completed) is rejected and the task stays dispatched.
   - `filesChanged`: Array of project-relative paths (no absolute paths, no `..` traversal, no `.git/`), files must exist on disk or be git-tracked deletions. Non-empty normally; it may be `[]` only when the evidence sets `noChange: true` with a non-empty `noChangeReason`, at least one named passing test, and an explicit `status: "success"` (a missing or null `status` is rejected); such a completion creates no checkpoint commit, tag, or worktree integration.
+  - Write-set gate: `filesChanged` must stay inside the task write set derived from the dispatched task's `targetFiles` (test-pattern files allowed only for roles that may write tests, never implementation); out-of-set entries are rejected naming the path and the task stays dispatched. Each Exact-files path inside the write set that evidence neither changed nor waived with a reason is flagged and rejected.
   - `tests`: Optional or empty array `[]` for non-testable tasks (e.g. docs, configs). Each entry is `{ name, status, command, result }`; `name` must be a non-empty string and `status` must be one of `passed`, `failed`, `skipped`.
   - `summary`: Non-empty string.
 - **Change Corroboration:** Dispatch records a baseline of the already-dirty paths with a SHA-256 of each. In the primary tree, at least one `filesChanged` path must be dirty now and either clean at dispatch or with different content, so edits inherited from an earlier task never corroborate. Non-git workspaces fall back to existence. Empty worktrees in worktree mode are rejected with code 1, except an explicit `noChange` completion (validated per the `filesChanged` rule above): it is accepted without corroboration and its task worktree and branch are removed (or recorded under `state.worktrees` for pruning when git refuses).
@@ -197,6 +199,8 @@ Step 4 turns each DAG task into a dispatched worker. Exactly one task is in flig
 ### Dispatch Prompt Contract
 Sections in order: `## Role Brief`, `## Dispatch Identity`, `## Task Context`, `## Worker Environment Determinism`, `## Description`, `## Assigned Acceptance Criteria`, `## Remaining Acceptance Criteria (do not regress)`, `## Target Files`, `## Scope Fence`, `## Dependency Context`, `## Prior Partial Progress`, `## Implementation Rules (sdw-rules)`, `## Test Discipline`, `## Prohibited Actions`, `## Evidence Schema`, `## Report Contract`, `## Finish Command`. Dependency context and prior progress are omitted when empty.
 
+The `## Scope Fence` block (and the fixer's `fixer-scope-fence` template) states a write fence: a worker may read any project file (the specification's Exact files first as primary context) and may write only files in the task write set, with role segregation preserved (test-author writes tests, implementation writes production, fixer writes finding files plus regression tests).
+
 Every prompt opens its rules section by requiring the worker to load the shared `sdw-rules` skill (installed under `.agents/skills/sdw-rules/` or `skills/sdw-rules/`); the bullets that follow are a summary, never a replacement.
 
 Prohibitions carried by every prompt: no `git commit`/`push`/`branch`/`checkout`/`worktree`/`tag`; no subagent spawning; no edits outside the scope fence; no edits to run state, prompt files, or the specification; no unexecuted test claims; no `status: "success"` while a criterion is unmet.
diff --git a/skills/sdw-run/scripts/artifact_writer.cjs b/skills/sdw-run/scripts/artifact_writer.cjs
index 8b49000..1e877fe 100644
--- a/skills/sdw-run/scripts/artifact_writer.cjs
+++ b/skills/sdw-run/scripts/artifact_writer.cjs
@@ -158,6 +158,23 @@ function writeStep3Artifact(options) {
       md += `\n`;
     }
 
+    // Exact Files Coverage (spec 00169 AC2)
+    md += `## Exact Files Coverage\n\n`;
+    const exactCoverage = dagPlan && dagPlan.exactFileCoverage;
+    const exactEntries = exactCoverage && Array.isArray(exactCoverage.entries) ? exactCoverage.entries : [];
+    if (exactEntries.length > 0) {
+      md += `| Path | Assigning Tasks | Status | Waiver Reason |\n`;
+      md += `|---|---|---|---|\n`;
+      for (const entry of exactEntries) {
+        const assigned = (entry.tasks && entry.tasks.length > 0) ? entry.tasks.join(', ') : 'none';
+        const waiver = entry.waiverReason ? String(entry.waiverReason).replace(/\|/g, '\\|') : '-';
+        md += `| \`${entry.path}\` | ${assigned} | ${entry.status || 'uncovered'} | ${waiver} |\n`;
+      }
+      md += `\n`;
+    } else {
+      md += `${(exactCoverage && exactCoverage.note) || 'n/a: no Exact files declared'}\n\n`;
+    }
+
     // Task Context Prompts
     md += `## Task Context Prompts\n\n`;
     const specNumberMatch = String(specSlug || '').match(/^(\d+)(?:-|$)/);
diff --git a/skills/sdw-run/scripts/dag_planner.cjs b/skills/sdw-run/scripts/dag_planner.cjs
index cd7c252..8fed572 100644
--- a/skills/sdw-run/scripts/dag_planner.cjs
+++ b/skills/sdw-run/scripts/dag_planner.cjs
@@ -207,6 +207,46 @@ function parseAcceptanceCriteria(specContent) {
   }));
 }
 
+function normalizeExactFilePath(raw) {
+  const trimmed = String(raw || '').trim()
+    .replace(/^[("'`\[]+/, '')
+    .replace(/[)"'`\],.;:]+$/, '');
+  if (!trimmed || /\s/.test(trimmed) || /[()<>"']/.test(trimmed)) return '';
+  const normalized = trimmed.replace(/\\/g, '/').replace(/^\.\//, '');
+  if (!normalized) return '';
+  if (!normalized.includes('/') && !/\.[A-Za-z0-9]+$/.test(normalized)) return '';
+  return normalized;
+}
+
+/**
+ * Extracts the specification's declared Exact files in declaration order.
+ * Reads every `Exact files and symbols:` line, strips parenthetical symbol
+ * hints, and normalizes paths (forward slashes, no leading `./`). A
+ * specification without the line declares no Exact files.
+ */
+function extractExactFiles(specContent) {
+  const text = String(specContent || '');
+  const seen = new Set();
+  const files = [];
+  const add = (raw) => {
+    const normalized = normalizeExactFilePath(raw);
+    if (!normalized || seen.has(normalized)) return;
+    seen.add(normalized);
+    files.push(normalized);
+  };
+  for (const match of text.matchAll(/^[ \t]*(?:[-*]\s*)?Exact files and symbols:[ \t]*([^\r\n]*)$/gmi)) {
+    const segment = match[1].replace(/\([^)]*\)/g, ' ');
+    const withoutBackticks = segment.replace(/`([^`\n]+)`/g, (full, token) => {
+      add(token);
+      return ' ';
+    });
+    for (const bare of withoutBackticks.matchAll(/(?:^|[\s,;:])((?:\.{0,2}\/)?(?:[A-Za-z0-9_.-]+\/)+[A-Za-z0-9_.-]+\.[A-Za-z0-9]+)(?=$|[\s,;:.])/g)) {
+      add(bare[1]);
+    }
+  }
+  return files;
+}
+
 function analyzeComplexity(specContent) {
   const acs = parseAcceptanceCriteria(specContent);
   const touchpoints = [];
@@ -541,6 +581,77 @@ function generateDagPlan(specContent, options) {
     overlappingPairs: taskOverlappingPairs
   };
 
+  // Step 3 Exact-files coverage decision: every declared Exact path must be
+  // assigned to a task write set or waived with a reason. An unassigned,
+  // unwaived path refuses the plan instead of dispatching an omitted fence.
+  const exactFiles = extractExactFiles(specContent || '');
+  const assignedByPath = new Map();
+  for (const task of tasks) {
+    for (const file of (task.targetFiles || [])) {
+      const normalized = normalizeExactFilePath(file);
+      if (!normalized) continue;
+      if (!assignedByPath.has(normalized)) assignedByPath.set(normalized, []);
+      if (!assignedByPath.get(normalized).includes(task.id)) assignedByPath.get(normalized).push(task.id);
+    }
+  }
+  const waiverMap = new Map();
+  const collectWaivers = (source) => {
+    if (!source) return;
+    if (Array.isArray(source)) {
+      for (const entry of source) {
+        if (entry && typeof entry === 'object') {
+          const key = normalizeExactFilePath(entry.path || entry.file);
+          const reason = typeof entry.reason === 'string' ? entry.reason.trim() : '';
+          if (key && reason) waiverMap.set(key, reason);
+        }
+      }
+      return;
+    }
+    if (typeof source === 'object') {
+      for (const [rawPath, rawReason] of Object.entries(source)) {
+        const key = normalizeExactFilePath(rawPath);
+        const reason = typeof rawReason === 'string' ? rawReason.trim() : '';
+        if (key && reason) waiverMap.set(key, reason);
+      }
+    }
+  };
+  collectWaivers(opts.exactFileWaivers);
+  collectWaivers(opts.waivers);
+  const exactFileEntries = exactFiles.map((filePath) => {
+    const assignedTasks = assignedByPath.get(filePath) || [];
+    const waiverReason = waiverMap.get(filePath) || null;
+    const status = assignedTasks.length > 0 ? 'assigned' : (waiverReason ? 'waived' : 'uncovered');
+    return {
+      path: filePath,
+      tasks: assignedTasks,
+      status,
+      ...(waiverReason ? { waiverReason } : {})
+    };
+  });
+  const uncoveredExactFiles = exactFileEntries.filter((entry) => entry.status === 'uncovered').map((entry) => entry.path);
+  const exactFileCoverage = {
+    exactFiles,
+    entries: exactFileEntries,
+    uncovered: uncoveredExactFiles,
+    advisories: [],
+    ...(exactFiles.length === 0 ? { note: 'n/a: no Exact files declared' } : {})
+  };
+  if (uncoveredExactFiles.length > 0) {
+    return {
+      refused: true,
+      reason: 'exact-files-uncovered',
+      error: `Exact files in no task write set: ${uncoveredExactFiles.join(', ')}`,
+      declaration: 'assign each Exact path to a task write set, record a waiver with a reason, or split the specification',
+      missingExactFiles: uncoveredExactFiles,
+      exactFileCoverage,
+      specSlug: slug,
+      complexity,
+      taskCount: units.length,
+      totalTasks: tasks.length,
+      tasks: []
+    };
+  }
+
   return {
     complexity,
     execMode: 'sequential',
@@ -549,6 +660,7 @@ function generateDagPlan(specContent, options) {
     levels: units.map((_, index) => tasks.filter((task) => task.level === index).map((task) => task.id)),
     fileDisjointness,
     taskFileDisjointness,
+    exactFileCoverage,
     tasks
   };
 }
@@ -560,6 +672,7 @@ module.exports = {
   findMissingFallbackFiles,
   readDeclaredNewFiles,
   resolveDeclaredTargetFiles,
+  extractExactFiles,
   parseAcceptanceCriteria,
   analyzeComplexity,
   DEFAULT_DAG_THRESHOLDS,
diff --git a/skills/sdw-run/scripts/evidence_validator.cjs b/skills/sdw-run/scripts/evidence_validator.cjs
index 410062b..66ffe8a 100644
--- a/skills/sdw-run/scripts/evidence_validator.cjs
+++ b/skills/sdw-run/scripts/evidence_validator.cjs
@@ -48,6 +48,43 @@ function isTestFile(filePath, patterns) {
   return pats.some(pat => globToRegex(pat).test(norm));
 }
 
+function normalizeWriteSetPath(filePath) {
+  return normalizePath(String(filePath || '').trim()).replace(/^\.\//, '');
+}
+
+/**
+ * Checks that every changed file belongs to the task write set (spec 00169
+ * AC3). Mirrors reviewEvaluator.validateFixScope: test-pattern files are
+ * allowed only for roles that may write tests, never for an implementation
+ * task.
+ */
+function validateWriteSet(filesChanged = [], writeSet = [], options = {}) {
+  const { taskRole, testPatterns } = options;
+  const allowed = new Set(
+    (Array.isArray(writeSet) ? writeSet : [])
+      .map(normalizeWriteSetPath)
+      .filter(Boolean)
+  );
+  const violations = [];
+  const files = Array.isArray(filesChanged) ? filesChanged : [];
+  for (const file of files) {
+    const normalized = normalizeWriteSetPath(file);
+    if (!normalized) continue;
+    const testFile = isTestFile(normalized, testPatterns);
+    if (taskRole === 'implementation' && testFile) {
+      violations.push(normalized);
+      continue;
+    }
+    if (allowed.has(normalized)) continue;
+    if (taskRole !== 'implementation' && testFile) continue;
+    violations.push(normalized);
+  }
+  return {
+    allowed: violations.length === 0,
+    violations
+  };
+}
+
 function resolveThroughSymlinks(absPath) {
   const resolved = path.resolve(absPath);
   let current = resolved;
@@ -382,6 +419,7 @@ module.exports = {
   DEFAULT_TEST_PATTERNS,
   globToRegex,
   isTestFile,
+  validateWriteSet,
   validateEvidence,
   validateEvidenceFile,
   turboPointerFile,
diff --git a/skills/sdw-run/scripts/implementation_runner.cjs b/skills/sdw-run/scripts/implementation_runner.cjs
index 30a7a5b..5b44def 100644
--- a/skills/sdw-run/scripts/implementation_runner.cjs
+++ b/skills/sdw-run/scripts/implementation_runner.cjs
@@ -210,6 +210,7 @@ function renderTaskPrompt(options) {
   prompt += `\n`;
 
   prompt += `## Scope Fence\n`;
+  prompt += `- **Write fence:** read any project file (the specification's Exact files first as primary context); write only files in the task write set below. Role segregation still governs which files each role may write.\n`;
   if (role === 'test_author') {
     prompt += `- **Permitted:** only test files matching configured test file patterns (${patternsDisplay}).\n`;
     prompt += `- **Forbidden:** modifying production code files. All non-test files are strictly prohibited.\n`;
diff --git a/skills/sdw-run/scripts/sdw_run.cjs b/skills/sdw-run/scripts/sdw_run.cjs
index 2ec9833..3823aeb 100644
--- a/skills/sdw-run/scripts/sdw_run.cjs
+++ b/skills/sdw-run/scripts/sdw_run.cjs
@@ -1416,9 +1416,12 @@ function printRunDryRunPlan(context) {
  */
 function refuseDagPlan(targetRoot, state, plan, options) {
   const isCapRefusal = plan.reason === 'cap-exceeded';
+  const isExactCoverageRefusal = plan.reason === 'exact-files-uncovered';
   const detail = plan.reason === 'missing-target-file'
     ? `fallback rule "${plan.fallbackRule}" names files the repository lacks: ${plan.missingFiles.join(', ')}`
-    : `the specification names no implementation file and declares no new file; ${plan.declaration}`;
+    : (isExactCoverageRefusal
+      ? `Exact files in no task write set: ${(plan.missingExactFiles || []).join(', ')}; ${plan.declaration || 'assign each Exact path to a task write set or record a waiver with a reason'}`
+      : `the specification names no implementation file and declares no new file; ${plan.declaration}`);
   const message = isCapRefusal
     ? (plan.error || `split-required tasks-needed=${plan.tasksNeeded} cap=5`)
     : `DAG plan refused (${plan.reason}): ${detail}.`;
@@ -4458,9 +4461,10 @@ function cmdTaskFinish(options) {
 
   // Load spec to validate AC IDs (fail closed: unknown-AC detection requires a known AC set)
   let specAcs = [];
+  let specContent = '';
   if (state.specPath) {
     try {
-      const specContent = fs.readFileSync(path.resolve(targetRoot, state.specPath), 'utf8');
+      specContent = fs.readFileSync(path.resolve(targetRoot, state.specPath), 'utf8');
       specAcs = dagPlanner.parseAcceptanceCriteria(specContent);
     } catch (e) {
       specAcs = [];
@@ -4534,6 +4538,88 @@ function cmdTaskFinish(options) {
     return 1;
   }
 
+  // Spec 00169 AC3: task-finish write-set enforcement. A non-empty task write
+  // set rejects out-of-set filesChanged entries; Exact files inside the write
+  // set that evidence neither changed nor waived with a reason are flagged.
+  const normalizeWriteSetEntry = (file) => normalizePath(String(file || '').trim()).replace(/^\.\//, '');
+  const taskRecordForWriteSet = state.steps[4].tasks[taskId] || {};
+  const rawWriteSet = Array.isArray(taskRecordForWriteSet.targetFiles) && taskRecordForWriteSet.targetFiles.length > 0
+    ? taskRecordForWriteSet.targetFiles
+    : (Array.isArray(targetTask.targetFiles) ? targetTask.targetFiles : []);
+  const writeSet = rawWriteSet.map(normalizeWriteSetEntry).filter(Boolean);
+  if (writeSet.length > 0 && Array.isArray(evidenceData.filesChanged) && evidenceData.filesChanged.length > 0) {
+    const writeSetCheck = evidenceValidator.validateWriteSet(evidenceData.filesChanged, writeSet, { taskRole, testPatterns });
+    if (!writeSetCheck.allowed) {
+      const existing = state.steps[4].tasks[taskId] || {};
+      state.steps[4].tasks[taskId] = {
+        ...existing,
+        id: taskId,
+        role: existing.role || taskRole,
+        title: existing.title || targetTask.title,
+        status: existing.status || 'dispatched',
+        writeSetViolations: writeSetCheck.violations
+      };
+      stateManager.saveRunState(targetRoot, state);
+      console.error(`Error: Task "${taskId}" modified files outside its task write set: ${writeSetCheck.violations.join(', ')}. The task stays dispatched; revert the out-of-set path(s) and resubmit evidence limited to: ${writeSet.join(', ')}.`);
+      return 1;
+    }
+  }
+  if (writeSet.length > 0 && !state.refineMode && evidenceData.noChange !== true && specContent) {
+    const writeSetSet = new Set(writeSet);
+    const exactFiles = dagPlanner.extractExactFiles(specContent)
+      .map(normalizeWriteSetEntry)
+      .filter((file) => writeSetSet.has(file));
+    const changedSet = new Set((Array.isArray(evidenceData.filesChanged) ? evidenceData.filesChanged : [])
+      .map(normalizeWriteSetEntry)
+      .filter(Boolean));
+    const waivers = new Map();
+    const addWaiver = (rawPath, rawReason) => {
+      const key = normalizeWriteSetEntry(rawPath);
+      const reason = typeof rawReason === 'string' ? rawReason.trim() : '';
+      if (key && reason) waivers.set(key, reason);
+    };
+    const collectWaivers = (source) => {
+      if (!source) return;
+      if (Array.isArray(source)) {
+        for (const entry of source) {
+          if (entry && typeof entry === 'object') addWaiver(entry.path || entry.file, entry.reason);
+        }
+        return;
+      }
+      if (typeof source === 'object') {
+        for (const [rawPath, rawReason] of Object.entries(source)) addWaiver(rawPath, rawReason);
+      }
+    };
+    collectWaivers(evidenceData.exactFileWaivers);
+    collectWaivers(evidenceData.waivedExactFiles);
+    const step3Output = (state.steps[3] && state.steps[3].output) || {};
+    for (const coverage of [step3Output.exactFileCoverage, state.exactFileCoverage]) {
+      if (!coverage || !Array.isArray(coverage.entries)) continue;
+      for (const entry of coverage.entries) {
+        if (entry && entry.waiverReason) addWaiver(entry.path, entry.waiverReason);
+      }
+      if (coverage.waivers) collectWaivers(coverage.waivers);
+    }
+    const unaddressedExactFiles = exactFiles.filter((file) => !changedSet.has(file) && !waivers.has(file));
+    if (unaddressedExactFiles.length > 0) {
+      const existing = state.steps[4].tasks[taskId] || {};
+      state.steps[4].tasks[taskId] = {
+        ...existing,
+        id: taskId,
+        role: existing.role || taskRole,
+        title: existing.title || targetTask.title,
+        status: existing.status || 'dispatched',
+        exactFileFlags: unaddressedExactFiles.map((filePath) => ({
+          path: filePath,
+          reason: 'Exact file inside the task write set was neither changed nor waived'
+        }))
+      };
+      stateManager.saveRunState(targetRoot, state);
+      console.error(`Error: Task "${taskId}" left Exact-files path(s) inside its write set unaddressed: ${unaddressedExactFiles.join(', ')}. Change each path in this task or record a waiver with a non-empty reason (exactFileWaivers), then resubmit; the task stays dispatched.`);
+      return 1;
+    }
+  }
+
   // Corroborate changes (Spec 015 AC13-AC15, Spec 028 AC27)
   let commitSha = null;
   const taskWorktreeRel = `.sdw/worktrees/${state.runId}/${taskId}`;
diff --git a/skills/sdw-run/templates/fixer-scope-fence.md b/skills/sdw-run/templates/fixer-scope-fence.md
index 7d8f94e..db80ee8 100644
--- a/skills/sdw-run/templates/fixer-scope-fence.md
+++ b/skills/sdw-run/templates/fixer-scope-fence.md
@@ -1,5 +1,5 @@
 ## Scope Fence & Target Files
-Your modifications are strictly enclosed by the scope fence below:
+This fence governs writes only: you may read any project file (the specification's Exact files first as primary context); you may write only files in the task write set below.
 - **Permitted target files:**
 {{TARGET_FILES}}
 - **Permitted regression test files:** Adding regression tests for a finding fix is permitted even when omitted from the target files list, for files matching {{TEST_PATTERNS}}.
diff --git a/skills/sdw-run/templates/implementation-rules.md b/skills/sdw-run/templates/implementation-rules.md
index 2e4bf68..d003ebf 100644
--- a/skills/sdw-run/templates/implementation-rules.md
+++ b/skills/sdw-run/templates/implementation-rules.md
@@ -1,5 +1,5 @@
 ## Implementation Rules (sdw-rules)
 Load and follow the shared `sdw-rules` skill before acting (installed under `.agents/skills/sdw-rules/` or `skills/sdw-rules/`). It is the canonical source for the rules below.
 - **Simplicity first:** write the minimum code that satisfies the assigned criteria; no speculative abstraction, layering, or configurability.
-- **Surgical changes:** touch only the scope fence; no drive-by refactors, renames, or formatting churn.
+- **Surgical changes:** write only files in the task write set (the scope fence); read any project file for context as needed; no drive-by refactors, renames, or formatting churn.
 - **No unrequested features:** implement exactly what the assigned criteria require.
diff --git a/skills/sdw-run/templates/test-author-instructions.md b/skills/sdw-run/templates/test-author-instructions.md
index f8d7225..5897101 100644
--- a/skills/sdw-run/templates/test-author-instructions.md
+++ b/skills/sdw-run/templates/test-author-instructions.md
@@ -1,5 +1,5 @@
 ## Test Authoring Instructions
-Write failing tests strictly asserting assigned acceptance criteria without modifying production code.
+Read any project file for context; write only test files in the task write set. Write failing tests strictly asserting assigned acceptance criteria without modifying production code.
 - For stateful specs (persisted state or multi-step lifecycles), write adversarial sequence tests covering multi-attempt/repeated attempts with distinct errors, failure recorded after completion (failure-after-completion/failure-after-success), read-only inputs, and legacy records predating any new marker/tag.
 - Derive at least one test from a named consumer/producer outside the spec's own files when the spec or the invariant sweep names one.
 - Negative tests must pin the exact expected fallback value: assert the exact fallback, not only a notEqual inequality check against the wrong outcome.
diff --git a/tests/sdw_00169_dag_config_fixture.test.cjs b/tests/sdw_00169_dag_config_fixture.test.cjs
new file mode 100644
index 0000000..1d30dca
--- /dev/null
+++ b/tests/sdw_00169_dag_config_fixture.test.cjs
@@ -0,0 +1,255 @@
+'use strict';
+
+// Spec 00169 AC4/AC5: a fixture specification mirroring 00162 (a schema key
+// plus its template value for `dag`, with `.sdw/config.json` in Exact files)
+// must plan DAG tasks whose write sets cover `.sdw/config.json`, and the
+// complete-coverage happy path must still pass. These tests pin the planner
+// output, the Step 3 coverage artifact, and the 00116 AC8 config/schema sync
+// invariant. No production code is modified here.
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const fs = require('node:fs');
+const os = require('node:os');
+const path = require('node:path');
+
+const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
+const artifactWriter = require('../skills/sdw-run/scripts/artifact_writer.cjs');
+
+const REPO_ROOT = path.resolve(__dirname, '..');
+const SLUG = '00162-dag-chunk-config-check-fixture';
+const CONFIG_FILE = '.sdw/config.json';
+const SCHEMA_FILE = '.sdw/config.schema.json';
+const REF_SCHEMA_FILE = 'skills/sdw-config/references/config.schema.json';
+const CONFIG_SCRIPT = 'skills/sdw-config/scripts/sdw_config.cjs';
+const DAG_TEMPLATE = { maxUnits: 5, maxAcsPerUnit: 5, maxFilesPerUnit: 3 };
+
+// Mirrors 00162: the spec declares `dag` template values, names its schema /
+// config / planner surfaces in prose, and lists `.sdw/config.json` in the
+// Exact files line. When targetFiles omits CONFIG_FILE this is exactly the
+// shape that used to surface only as a Step 4 full-suite failure.
+function buildFixture(options = {}) {
+  const exactFiles = options.exactFiles || [
+    CONFIG_SCRIPT,
+    SCHEMA_FILE,
+    REF_SCHEMA_FILE,
+    CONFIG_FILE
+  ];
+  const lines = [
+    '---',
+    `slug: ${SLUG}`,
+    'title: "fixture for DAG task write-set coverage of the config template"',
+    '---',
+    '# Specification',
+    '',
+    '## Description',
+    'The `dag` schema key carries its template value in `.sdw/config.json`.',
+    '',
+    '## Acceptance Criteria',
+    '- AC1: The system shall persist the dag thresholds in .sdw/config.json.',
+    '- AC2: The system shall keep both config schemas in sync with the template.',
+    '- AC3: The system shall chunk complex units by the configured dag sizes.',
+    '- AC4: The system shall reject a non-positive dag value by key.',
+    '',
+    '## Body',
+    `The \`dag\` schema key defaults to ${JSON.stringify(DAG_TEMPLATE)}; ` +
+    'the template config carries the same values so schema and template stay in sync.',
+    '',
+    `Exact files and symbols: ${exactFiles.map((f) => `\`${f}\``).join(', ')}.`,
+    ''
+  ];
+  return lines.join('\n');
+}
+
+function planFor(options = {}) {
+  const targetFiles = options.targetFiles || [CONFIG_FILE, SCHEMA_FILE, REF_SCHEMA_FILE, CONFIG_SCRIPT];
+  return dagPlanner.generateDagPlan(buildFixture(options), {
+    slug: SLUG,
+    blueprint: { targetFiles },
+    targetRoot: REPO_ROOT,
+    segregateTests: false,
+    quiet: true
+  });
+}
+
+function allWriteSets(plan) {
+  return (plan.tasks || []).flatMap((task) => task.targetFiles || []);
+}
+
+function coverageEntry(plan, filePath) {
+  const entries = (plan.exactFileCoverage && plan.exactFileCoverage.entries) || [];
+  return entries.find((entry) => entry.path === filePath);
+}
+
+// ------------------------------------------------------------------ AC4 ---
+
+test('AC4: a fixture mirroring 00162 produces DAG write sets covering .sdw/config.json', () => {
+  const plan = planFor();
+
+  assert.notEqual(plan.refused, true, `complete coverage must not refuse Step 3: ${plan.error || ''}`);
+  assert.ok((plan.tasks || []).length > 0, 'a covered fixture still produces DAG tasks');
+  assert.ok(
+    allWriteSets(plan).includes(CONFIG_FILE),
+    `some task write set must contain ${CONFIG_FILE}; got ${JSON.stringify(allWriteSets(plan))}`
+  );
+});
+
+test('AC4: the complete-coverage happy path records .sdw/config.json as assigned to a task', () => {
+  const plan = planFor();
+
+  const entry = coverageEntry(plan, CONFIG_FILE);
+  assert.ok(entry, `the coverage table names ${CONFIG_FILE}`);
+  assert.equal(entry.status, 'assigned', 'a written Exact path is assigned, not uncovered or waived');
+  assert.ok(Array.isArray(entry.tasks) && entry.tasks.length > 0, 'the coverage row names the assigning task ids');
+  for (const taskId of entry.tasks) {
+    const task = (plan.tasks || []).find((t) => t.id === taskId);
+    assert.ok(task, `assigning task ${taskId} exists in the plan`);
+    assert.ok(
+      (task.targetFiles || []).includes(CONFIG_FILE),
+      `assigning task ${taskId} actually carries ${CONFIG_FILE} in its write set`
+    );
+  }
+});
+
+test('AC4: the coverage decision is byte-stable and deduplicates repeated Exact paths in declaration order', () => {
+  const first = planFor();
+  const second = planFor();
+  assert.deepStrictEqual(
+    second.exactFileCoverage,
+    first.exactFileCoverage,
+    're-planning the same fixture yields a byte-stable coverage table'
+  );
+
+  const duplicateSpec = buildFixture({ exactFiles: [CONFIG_FILE, './' + CONFIG_FILE, SCHEMA_FILE] });
+  assert.deepStrictEqual(
+    dagPlanner.extractExactFiles(duplicateSpec),
+    [CONFIG_FILE, SCHEMA_FILE],
+    'Exact paths are normalized and deduplicated in declaration order'
+  );
+});
+
+test('AC4: a fixture with duplicate declarations keeps one assigned coverage row for .sdw/config.json', () => {
+  const plan = dagPlanner.generateDagPlan(
+    buildFixture({ exactFiles: [CONFIG_FILE, './' + CONFIG_FILE, SCHEMA_FILE] }),
+    {
+      slug: SLUG,
+      blueprint: { targetFiles: [CONFIG_FILE, SCHEMA_FILE] },
+      targetRoot: REPO_ROOT,
+      segregateTests: false,
+      quiet: true
+    }
+  );
+
+  assert.notEqual(plan.refused, true, 'duplicate declarations are deduplicated, not refused');
+  const rows = (plan.exactFileCoverage.entries || []).filter((entry) => entry.path === CONFIG_FILE);
+  assert.equal(rows.length, 1, 'the config path appears once in the coverage table');
+  assert.equal(rows[0].status, 'assigned');
+});
+
+test('AC4: the Step 3 artifact renders the coverage table with the assigning task and status', () => {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00169-step3-artifact-'));
+  try {
+    const plan = planFor();
+    const artifactsDir = path.join(root, 'artifacts');
+    const rel = artifactWriter.writeStep3Artifact({
+      targetRoot: root,
+      specSlug: SLUG,
+      runId: 'run-ac4-step3',
+      dagPlan: plan,
+      artifactsDir
+    });
+    assert.ok(rel, 'Step 3 artifact is persisted');
+
+    const artifact = fs.readFileSync(path.join(artifactsDir, `${SLUG}-step-3.md`), 'utf8');
+    assert.match(artifact, /## Exact Files Coverage/, 'artifact carries the coverage section');
+    assert.match(artifact, /\|\s*`\.sdw\/config\.json`\s*\|/, 'coverage table has a row for the config path');
+    assert.match(artifact, /assigned/, 'the row shows the path as assigned');
+    const entry = coverageEntry(plan, CONFIG_FILE);
+    for (const taskId of entry.tasks) {
+      assert.ok(artifact.includes(taskId), `coverage row names assigning task ${taskId}`);
+    }
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('AC4: a spec with no Exact files line keeps the happy path and records the n/a note', () => {
+  const lines = buildFixture().split('\n').filter((line) => !line.startsWith('Exact files and symbols:'));
+  const plan = dagPlanner.generateDagPlan(lines.join('\n'), {
+    slug: SLUG,
+    blueprint: { targetFiles: [CONFIG_SCRIPT] },
+    targetRoot: REPO_ROOT,
+    segregateTests: false,
+    quiet: true
+  });
+
+  assert.notEqual(plan.refused, true, 'a spec declaring no Exact files stays green');
+  assert.ok((plan.tasks || []).length > 0);
+  assert.deepStrictEqual(dagPlanner.extractExactFiles(lines.join('\n')), [], 'no Exact files are declared');
+  assert.equal(
+    plan.exactFileCoverage.note,
+    'n/a: no Exact files declared',
+    'the negative fallback is the exact n/a note, not an empty or failing table'
+  );
+});
+
+test('AC4: an uncovered Exact path refuses Step 3 and dispatches no tasks', () => {
+  // Boundary of the happy path: the fixture is green only while coverage is
+  // complete. Remove the config path from every write set and Step 3 refuses.
+  const plan = planFor({ exactFiles: [CONFIG_FILE], targetFiles: [SCHEMA_FILE, CONFIG_SCRIPT] });
+
+  assert.equal(plan.refused, true, 'an unassigned, unwaived Exact path refuses the plan');
+  assert.equal(plan.reason, 'exact-files-uncovered', 'the refusal names the coverage decision');
+  assert.ok(plan.missingExactFiles.includes(CONFIG_FILE), 'the refusal names the uncovered config path');
+  assert.match(plan.error, /\.sdw\/config\.json/, 'the refusal message pins the exact path');
+  assert.deepEqual(plan.tasks, [], 'no task is dispatched from a refused coverage plan');
+});
+
+test('AC4: the 00116 AC8 sync invariant passes for the fixture once the dag template value is written', () => {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00169-config-sync-fixture-'));
+  try {
+    const config = {
+      specsDir: '{projectRoot}/.sdw/specs',
+      dag: DAG_TEMPLATE
+    };
+    const schema = {
+      type: 'object',
+      properties: {
+        specsDir: { type: 'string' },
+        dag: {
+          type: 'object',
+          properties: Object.fromEntries(Object.keys(DAG_TEMPLATE).map((key) => [key, { type: 'integer', minimum: 1 }]))
+        }
+      }
+    };
+    const schemaText = JSON.stringify(schema, null, 2);
+    fs.mkdirSync(path.join(root, '.sdw'), { recursive: true });
+    fs.mkdirSync(path.join(root, 'skills', 'sdw-config', 'references'), { recursive: true });
+    fs.writeFileSync(path.join(root, CONFIG_FILE), JSON.stringify(config, null, 2), 'utf8');
+    fs.writeFileSync(path.join(root, SCHEMA_FILE), schemaText, 'utf8');
+    fs.writeFileSync(path.join(root, REF_SCHEMA_FILE), schemaText, 'utf8');
+
+    const parsedConfig = JSON.parse(fs.readFileSync(path.join(root, CONFIG_FILE), 'utf8'));
+    const mainSchemaText = fs.readFileSync(path.join(root, SCHEMA_FILE), 'utf8');
+    const refSchemaText = fs.readFileSync(path.join(root, REF_SCHEMA_FILE), 'utf8');
+    assert.equal(refSchemaText, mainSchemaText, 'both schema copies stay byte-identical');
+
+    const mainSchema = JSON.parse(mainSchemaText);
+    for (const [label, candidate] of [['main', mainSchema], ['reference', JSON.parse(refSchemaText)]]) {
+      assert.ok(candidate.properties && typeof candidate.properties === 'object', `${label} schema declares properties`);
+      assert.deepEqual(
+        Object.keys(parsedConfig).filter((key) => !(key in candidate.properties)),
+        [],
+        `${label} schema declares every fixture config key, including dag`
+      );
+      assert.deepEqual(
+        Object.keys(candidate.properties).filter((key) => !(key in parsedConfig)),
+        [],
+        `${label} schema has no property absent from the fixture config`
+      );
+      assert.ok('dag' in parsedConfig && 'dag' in candidate.properties, 'the dag template value is synced in both');
+    }
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
diff --git a/tests/sdw_00169_task_write_set.test.cjs b/tests/sdw_00169_task_write_set.test.cjs
new file mode 100644
index 0000000..7838373
--- /dev/null
+++ b/tests/sdw_00169_task_write_set.test.cjs
@@ -0,0 +1,323 @@
+'use strict';
+
+// Spec 00169 AC1 + AC3: the task and fixer prompts state a write fence (read any
+// project file, write only the task write set), role segregation is preserved,
+// and task finish rejects out-of-set files and flags unaddressed Exact files.
+// Failing-first tests; no production code is modified here.
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const fs = require('fs');
+const path = require('path');
+const os = require('os');
+
+const implementationRunner = require('../skills/sdw-run/scripts/implementation_runner.cjs');
+const reviewEvaluator = require('../skills/sdw-run/scripts/review_evaluator.cjs');
+const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
+const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
+
+const TASK_ID = 'task-1-impl';
+const SLUG = '00169-ac3-fixture';
+const IMPL_FILE = 'src/dag_planner.cjs';
+const CONFIG_FILE = '.sdw/config.json';
+
+// ---------- AC1: write-fence wording in task and fixer prompts ----------
+
+function scopeSection(prompt) {
+  const start = prompt.indexOf('## Scope Fence');
+  assert.notEqual(start, -1, 'prompt contains a Scope Fence section');
+  const rest = prompt.slice(start + 1);
+  const nextHeading = rest.search(/\n## /);
+  return nextHeading === -1 ? prompt.slice(start) : prompt.slice(start, start + 1 + nextHeading);
+}
+
+function assertWriteFenceWording(section, label) {
+  assert.match(
+    section,
+    /read\s+any\s+(?:project|repository|repo)\s+file/i,
+    `${label}: the fence states the worker may read any project file`
+  );
+  assert.match(
+    section,
+    /write\s+only/i,
+    `${label}: the fence states the restriction governs writes ("write only")`
+  );
+  assert.match(
+    section,
+    /write\s+set/i,
+    `${label}: the fence names the task write set`
+  );
+  assert.doesNotMatch(
+    section,
+    /do\s+not\s+read|must\s+not\s+read|read.only|reads?\s+(?:are|is)\s+(?:restricted|limited|enclosed|confined)/i,
+    `${label}: the fence carries no read-restriction or read-territory wording`
+  );
+}
+
+test('AC1: implementation task prompt states the write fence with role segregation preserved', () => {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00169-ac1-impl-'));
+  try {
+    const rendered = implementationRunner.renderTaskPrompt({
+      targetRoot: root,
+      specSlug: SLUG,
+      runId: 'run-ac1-impl',
+      task: {
+        id: TASK_ID,
+        role: 'implementation',
+        title: 'Implement',
+        coveredAcs: ['AC1'],
+        targetFiles: [IMPL_FILE]
+      },
+      specAcs: [{ id: 'AC1', text: 'The system shall persist the config values.' }],
+      enableTestingFeatures: true
+    });
+    const section = scopeSection(fs.readFileSync(rendered.promptFileAbs, 'utf8'));
+    assertWriteFenceWording(section, 'implementation task prompt');
+    assert.match(section, /\*\*Permitted:\*\*/, 'permitted write targets are still named');
+    assert.match(section, /\*\*Forbidden:\*\*/, 'forbidden write targets are still named');
+    assert.match(section, /test file/i, 'role segregation: implementation still excludes test files');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('AC1: test-author task prompt states the write fence with role segregation preserved', () => {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00169-ac1-test-'));
+  try {
+    const rendered = implementationRunner.renderTaskPrompt({
+      targetRoot: root,
+      specSlug: SLUG,
+      runId: 'run-ac1-test',
+      task: {
+        id: 'task-1-test',
+        role: 'test_author',
+        title: 'Author Tests',
+        coveredAcs: ['AC1'],
+        targetFiles: ['tests/sdw_00169_task_write_set.test.cjs']
+      },
+      specAcs: [{ id: 'AC1', text: 'The system shall persist the config values.' }],
+      enableTestingFeatures: true
+    });
+    const section = scopeSection(fs.readFileSync(rendered.promptFileAbs, 'utf8'));
+    assertWriteFenceWording(section, 'test-author task prompt');
+    assert.match(section, /production code/i, 'role segregation: test author still excludes production files');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('AC1: fixer prompt states the write fence and keeps permitted and forbidden write targets', () => {
+  const prompt = reviewEvaluator.buildFixerPrompt({
+    slug: SLUG,
+    runId: 'run-ac1-fixer',
+    iteration: 1,
+    findings: [],
+    targetFiles: [IMPL_FILE],
+    skillsRoot: 'skills',
+    instructions: '',
+    traps: []
+  });
+  const section = scopeSection(prompt);
+  assertWriteFenceWording(section, 'fixer prompt');
+  assert.match(section, /Permitted target files/i, 'fixer fence still names permitted target files');
+  assert.match(section, /FORBIDDEN/i, 'fixer fence still forbids non-target writes');
+  assert.match(section, /regression test/i, 'fixer role segregation: regression tests remain permitted');
+});
+
+// ---------- AC3: task-finish write-set enforcement ----------
+
+function makeRoot() {
+  return fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00169-ac3-'));
+}
+
+function writeFixtureFiles(root, files) {
+  for (const rel of files) {
+    const abs = path.join(root, rel);
+    fs.mkdirSync(path.dirname(abs), { recursive: true });
+    if (!fs.existsSync(abs)) {
+      fs.writeFileSync(abs, rel === CONFIG_FILE ? '{}\n' : `fixture ${rel}\n`, 'utf8');
+    }
+  }
+}
+
+function buildSpecText(exactFiles) {
+  return [
+    '---',
+    `slug: ${SLUG}`,
+    'title: "fixture"',
+    '---',
+    '# Specification',
+    '',
+    '## Acceptance Criteria',
+    '- AC1: The system shall persist the config values.',
+    '',
+    `Exact files and symbols: ${exactFiles.map(f => `\`${f}\``).join(', ')}.`,
+    ''
+  ].join('\n');
+}
+
+function seedState(root, options = {}) {
+  const runId = options.runId || 'run-00169-ac3';
+  const specRel = '.sdw/specs/00169-ac3-fixture.md';
+  fs.mkdirSync(path.join(root, '.sdw', 'specs'), { recursive: true });
+  fs.writeFileSync(path.join(root, specRel), buildSpecText(options.exactFiles || [CONFIG_FILE]), 'utf8');
+
+  const task = {
+    id: TASK_ID,
+    role: 'implementation',
+    title: 'Implement',
+    coveredAcs: ['AC1'],
+    targetFiles: options.writeSet || [IMPL_FILE]
+  };
+  // A second pending task keeps task finish from entering the all-tasks-done
+  // verification path once an unfixed run wrongly accepts the evidence.
+  const pendingTask = { id: 'task-2-impl', role: 'implementation', title: 'Later', coveredAcs: [], targetFiles: [] };
+  const state = {
+    orchestrator: 'sdw-run',
+    runId,
+    specSlug: SLUG,
+    specPath: specRel,
+    status: 'running',
+    currentStep: 4,
+    totalSteps: 8,
+    // Legacy shape: no Step 3 coverage metadata. Write-set enforcement must
+    // still apply to a task finished against this plan.
+    steps: {
+      3: { name: 'dag', status: 'completed', output: { tasks: [task, pendingTask] } },
+      4: {
+        name: 'implementation',
+        status: 'awaiting_implementation',
+        tasks: {},
+        gates: {},
+        dispatch: {
+          activeTaskId: TASK_ID,
+          sequence: 1,
+          dispatchedAt: '2026-01-01T00:00:00.000Z',
+          abandonments: []
+        }
+      }
+    },
+    dagTasks: [task, pendingTask]
+  };
+  stateManager.saveRunState(root, state);
+  return runId;
+}
+
+function writeEvidence(root, filesChanged, rel = '.sdw/state/evidence.json') {
+  const abs = path.join(root, rel);
+  fs.mkdirSync(path.dirname(abs), { recursive: true });
+  const evidence = {
+    taskId: TASK_ID,
+    acIds: ['AC1'],
+    filesChanged,
+    status: 'success',
+    tests: [{ name: 'focused check', status: 'passed', command: 'node --check src/dag_planner.cjs', result: 'exit 0' }],
+    summary: 'fixture evidence'
+  };
+  fs.writeFileSync(abs, JSON.stringify(evidence, null, 2), 'utf8');
+  return rel;
+}
+
+function finish(root, runId, evidenceRel) {
+  const originalError = console.error;
+  const originalLog = console.log;
+  const originalWarn = console.warn;
+  const output = [];
+  const capture = (...args) => { output.push(args.map(String).join(' ')); };
+  console.error = capture;
+  console.log = capture;
+  console.warn = capture;
+  let code;
+  try {
+    code = sdwRun.cmdTaskFinish({
+      root,
+      runId,
+      taskId: TASK_ID,
+      evidencePath: evidenceRel,
+      noWorktrees: true,
+      noTaskCheckpoint: true,
+      skipSecurity: true
+    });
+  } finally {
+    console.error = originalError;
+    console.log = originalLog;
+    console.warn = originalWarn;
+  }
+  return { code, output: output.join('\n') };
+}
+
+function rejectedPathInState(root, runId, filePath) {
+  const state = stateManager.loadRunState(root, runId);
+  const taskRecord = (state.steps[4].tasks || {})[TASK_ID] || {};
+  return Object.entries(taskRecord).some(([key, value]) => {
+    if (!/violation|reject|forbidden|outside|write.?set|fence/i.test(key)) return false;
+    return JSON.stringify(value).includes(filePath);
+  });
+}
+
+test('AC3: task finish rejects an out-of-set filesChanged entry by name and leaves the task dispatched', () => {
+  const root = makeRoot();
+  try {
+    writeFixtureFiles(root, [IMPL_FILE, 'README.md']);
+    const runId = seedState(root);
+    const evidenceRel = writeEvidence(root, ['README.md']);
+    const { code, output } = finish(root, runId, evidenceRel);
+
+    assert.notEqual(code, 0, 'a file outside the task write set must fail task finish');
+    assert.ok(
+      output.includes('README.md') || rejectedPathInState(root, runId, 'README.md'),
+      `the rejection names the out-of-set path; output=${output}`
+    );
+    const after = stateManager.loadRunState(root, runId);
+    assert.equal(after.steps[4].dispatch.activeTaskId, TASK_ID, 'the rejected task stays dispatched for a corrected retry');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('AC3: repeated attempts with distinct out-of-set files are each rejected by name', () => {
+  const root = makeRoot();
+  try {
+    writeFixtureFiles(root, [IMPL_FILE, 'README.md', 'docs/guide.md']);
+    const runId = seedState(root);
+
+    const first = finish(root, runId, writeEvidence(root, ['README.md'], '.sdw/state/attempt-1.json'));
+    assert.ok(
+      first.output.includes('README.md') || rejectedPathInState(root, runId, 'README.md'),
+      `first attempt names README.md; output=${first.output}`
+    );
+    const afterFirst = stateManager.loadRunState(root, runId);
+    assert.equal(afterFirst.steps[4].dispatch.activeTaskId, TASK_ID, 'first rejection keeps the task dispatched');
+
+    const second = finish(root, runId, writeEvidence(root, ['docs/guide.md'], '.sdw/state/attempt-2.json'));
+    assert.ok(
+      second.output.includes('docs/guide.md') || rejectedPathInState(root, runId, 'docs/guide.md'),
+      `second attempt names its own out-of-set path; output=${second.output}`
+    );
+    const afterSecond = stateManager.loadRunState(root, runId);
+    assert.equal(afterSecond.steps[4].dispatch.activeTaskId, TASK_ID, 'second rejection keeps the task dispatched');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('AC3: task finish flags an Exact file inside the write set that evidence neither changed nor waived', () => {
+  const root = makeRoot();
+  try {
+    writeFixtureFiles(root, [IMPL_FILE, CONFIG_FILE]);
+    const runId = seedState(root, { writeSet: [IMPL_FILE, CONFIG_FILE], exactFiles: [CONFIG_FILE] });
+    const evidenceRel = writeEvidence(root, [IMPL_FILE]);
+    const { output } = finish(root, runId, evidenceRel);
+
+    const after = stateManager.loadRunState(root, runId);
+    const taskRecord = (after.steps[4].tasks || {})[TASK_ID] || {};
+    const flagEntries = Object.entries(taskRecord).filter(([key]) => /exact|unaddress|waiv|flag|missing|coverage|audit|unchange|unwritten|gap/i.test(key));
+    const flaggedInState = flagEntries.some(([, value]) => JSON.stringify(value).includes(CONFIG_FILE));
+    assert.ok(
+      output.includes(CONFIG_FILE) || flaggedInState,
+      `task finish must flag the unaddressed in-set Exact path ${CONFIG_FILE}; output=${output}`
+    );
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
diff --git a/tests/sdw_00169_write_set_coverage.test.cjs b/tests/sdw_00169_write_set_coverage.test.cjs
new file mode 100644
index 0000000..050cac8
--- /dev/null
+++ b/tests/sdw_00169_write_set_coverage.test.cjs
@@ -0,0 +1,117 @@
+'use strict';
+
+// Spec 00169 AC2: Step 3 must not let a specification-required Exact file fall
+// out of every task write set and surface only as a Step 4 full-suite failure.
+// These are failing-first tests for the Exact-files parser and the Step 3
+// coverage decision; no production code is modified here.
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const path = require('path');
+
+const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
+
+const REPO_ROOT = path.resolve(__dirname, '..');
+const CONFIG_FILE = '.sdw/config.json';
+const TARGET_FILE = 'skills/sdw-config/scripts/sdw_config.cjs';
+const SLUG = '00999-config-sync-coverage';
+
+function buildSpec(options = {}) {
+  const exactFiles = options.exactFiles || [CONFIG_FILE];
+  const lines = [
+    '---',
+    `slug: ${SLUG}`,
+    `title: "${SLUG}"`,
+    '---',
+    '# Specification',
+    '',
+    '## Description',
+    'Exercises Exact-files write-set coverage.',
+    '',
+    '## Acceptance Criteria',
+    '- AC1: The system shall persist the dag thresholds in the config template.',
+    '- AC2: The system shall keep the config schemas in sync.',
+    ''
+  ];
+  if (!options.noExact) {
+    lines.push(`Exact files and symbols: ${exactFiles.map(f => `\`${f}\``).join(', ')}.`);
+    lines.push('');
+  }
+  return lines.join('\n');
+}
+
+function planFor(options = {}) {
+  return dagPlanner.generateDagPlan(buildSpec(options), {
+    slug: SLUG,
+    blueprint: { targetFiles: options.targetFiles || [TARGET_FILE] },
+    targetRoot: REPO_ROOT,
+    segregateTests: false,
+    quiet: true
+  });
+}
+
+// A coverage decision may surface as a refusal, a coverage table, a blocking
+// advisory, or a waiver record. Accept any of those shapes but not silence.
+function coverageSignal(plan, filePath) {
+  for (const [key, value] of Object.entries(plan || {})) {
+    if (!/coverage|advis|waiv|uncover|exact|missing/i.test(key)) continue;
+    if (JSON.stringify(value).includes(filePath)) return true;
+  }
+  return false;
+}
+
+test('AC2: dagPlanner exposes an Exact-files parser for Step 3', () => {
+  assert.equal(
+    typeof dagPlanner.extractExactFiles,
+    'function',
+    'Step 3 needs dagPlanner.extractExactFiles to read the Exact files and symbols line'
+  );
+});
+
+test('AC2: extractExactFiles returns normalized project-relative paths from the Exact files line', () => {
+  const spec = buildSpec({
+    exactFiles: ['./.sdw/config.json', 'skills\\sdw-run\\scripts\\dag_planner.cjs']
+  });
+  assert.deepStrictEqual(
+    dagPlanner.extractExactFiles(spec),
+    [CONFIG_FILE, 'skills/sdw-run/scripts/dag_planner.cjs'],
+    'Exact paths are forward-slashed and stripped of a leading ./, in declaration order'
+  );
+});
+
+test('AC2: a specification with no Exact files line parses an empty Exact-files set', () => {
+  assert.deepStrictEqual(
+    dagPlanner.extractExactFiles(buildSpec({ noExact: true })),
+    [],
+    'a specification that declares no Exact files has nothing to cover, not a failure'
+  );
+});
+
+test('AC2: Step 3 does not silently omit an unassigned, unwaived Exact config path', () => {
+  const plan = planFor({ targetFiles: [TARGET_FILE] });
+  const assigned = (plan.tasks || []).some((task) => (task.targetFiles || []).includes(CONFIG_FILE));
+  const refused = plan.refused === true;
+  const surfaced = coverageSignal(plan, CONFIG_FILE);
+  assert.ok(
+    assigned || refused || surfaced,
+    `Step 3 must assign, waive, refuse, or record a blocking advisory for ${CONFIG_FILE} instead of dispatching a plan that omits it; plan=${JSON.stringify(plan).slice(0, 800)}`
+  );
+});
+
+test('AC2: a refused Step 3 names the Exact path no write set covers', () => {
+  const plan = planFor({ targetFiles: [TARGET_FILE] });
+  if (plan.refused === true) {
+    assert.match(
+      JSON.stringify(plan),
+      /\.sdw\/config\.json/,
+      'a fail-closed Step 3 names the uncovered Exact path so dispatch can report it'
+    );
+  }
+});
+
+test('AC2: complete coverage does not fail Step 3 or raise an advisory for the covered path', () => {
+  const plan = planFor({ targetFiles: [CONFIG_FILE, TARGET_FILE] });
+  assert.notEqual(plan.refused, true, 'an Exact file assigned to a task write set keeps Step 3 green');
+  const assigned = (plan.tasks || []).some((task) => (task.targetFiles || []).includes(CONFIG_FILE));
+  assert.equal(assigned, true, 'the covered Exact file is present in a task write set');
+});
diff --git a/tests/sdw_run_prompt_templates.test.cjs b/tests/sdw_run_prompt_templates.test.cjs
index a2ad5ea..8ab9fd3 100644
--- a/tests/sdw_run_prompt_templates.test.cjs
+++ b/tests/sdw_run_prompt_templates.test.cjs
@@ -73,7 +73,7 @@ test('AC3: implementation prompt hash matches the pre-refactor golden', () => {
     // pin stays byte-exact everywhere else. The pin assertion inlines the
     // normalization call so the AC3 audit below can verify it syntactically.
     const raw = renderGoldenImplementationPrompt(base);
-    assert.equal(sha256(implementationRunner.normalizePromptPaths(raw)), 'afaba20e0787b744a933efa5e8749e7d2e51219acc2cab9aae9a44ee7b1d8cd1');
+    assert.equal(sha256(implementationRunner.normalizePromptPaths(raw)), '1cafbd44c8e4c87ecabe0178b652642e69def5455fa90b532fcccf35b9a09098');
   } finally {
     fs.rmSync(base, { recursive: true, force: true });
   }
@@ -111,7 +111,7 @@ test('AC3: fixer prompt hash matches the pre-refactor golden', () => {
     }],
     targetFiles: ['lib/a.cjs', 'lib/b.cjs']
   });
-  assert.equal(sha256(implementationRunner.normalizePromptPaths(prompt)), 'd77b11e3f5a3ae94d07f497190b85b29db8b401f03f0defa9f240f5a03437b87');
+  assert.equal(sha256(implementationRunner.normalizePromptPaths(prompt)), 'c32327a343ce3199a234d06752751fd3e69a54836be79914528c26601ae9f082');
 });
 
 test('AC1: template inventory present under skills/sdw-run/templates/', () => {
@@ -179,7 +179,7 @@ test('00130 AC1: the finish-command script path is normalized out of the prompt
     );
     assert.equal(
       sha256(implementationRunner.normalizePromptPaths(raw)),
-      'afaba20e0787b744a933efa5e8749e7d2e51219acc2cab9aae9a44ee7b1d8cd1',
+      '1cafbd44c8e4c87ecabe0178b652642e69def5455fa90b532fcccf35b9a09098',
       'the golden pin is computed over the normalized prompt, not the raw checkout-bound bytes'
     );
   } finally {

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
