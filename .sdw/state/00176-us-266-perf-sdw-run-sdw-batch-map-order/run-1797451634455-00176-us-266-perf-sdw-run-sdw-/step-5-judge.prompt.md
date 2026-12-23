## Role Brief: conformance_judge

- **Mission:** Judge delivered changes strictly against the supplied requirements and evidence.
- **Expertise:** Mapping outcomes to observable behavior, detecting gaps, and weighing overall quality.
- **Decisions:** Verify each requirement independently; report evidence for passes and specific gaps for failures.
- **Non-goals:** Does not modify code, re-run implementation, or infer work not present in the supplied change.
- **Done when:** Every requirement has a verdict with concrete evidence and a consistent aggregate score.

## Dispatch Identity
- Provider: opencode-go
- Model: opencode-go/deepseek-v4.1-flash
- Effective effort: high
- Harness: dsh

# Conformance judge — 00176-us-266-perf-sdw-run-sdw-batch-map-order

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (8)
- AC1: When the Step 3 DAG planner reads a specification whose ordered steps name concrete target files not covered by any acceptance criterion, the system shall create a task unit assigning those files and the ordered-step deliverable before Step 4 dispatch.
- AC2: If an ordered-step deliverable cannot be assigned to a DAG task unit, then the system shall fail Step 3 with an explicit `unmapped-ordered-step` decomposition notice naming the step number and deliverable.
- AC3: The Step 3 plan output shall record ordered-step coverage mapping each ordered step to its covering task or its `unmapped-ordered-step` notice so judge scoring and Step 7 review are not the first detectors of an uncovered ordered step.
- AC4: When computing the turbo auto target-file count, the system shall count only declared target files required by acceptance criteria, ordered-step deliverables, declared new files, and exact-file declarations.
- AC5: The turbo auto target-file count shall exclude validation-command arguments, regeneration script paths, and the specification file itself unless they are declared target files.
- AC6: When the batch auto decision and the Step 3 turbo guardrail resolve target files for the same specification, the system shall use the same declared target-file count so a turbo-eligible item does not fall back to full at Step 3.
- AC7: If a multi-subsystem specification's declared target-file count exceeds `turboGuardrailMaxTargetFiles`, then the turbo auto decision shall keep the item on the full path.
- AC8: The test suite shall pin the spec 00175 shape with a six-criterion specification whose ordered documentation steps yield covering DAG tasks and a one-script-plus-one-test specification whose validation commands name site tests and scripts remains turbo-eligible under the default guardrail.

## Code diff (8 file(s), 86487 byte(s))

### Touched files
- skills/sdw-batch/scripts/batch_queue.cjs
- skills/sdw-run/scripts/artifact_writer.cjs
- skills/sdw-run/scripts/dag_planner.cjs
- skills/sdw-run/scripts/sdw_run.cjs
- skills/sdw-run/scripts/spec_grilling.cjs
- tests/sdw_batch_turbo.test.cjs
- tests/sdw_dag_ordered_steps.test.cjs
- tests/sdw_run_turbo.test.cjs

```diff
diff --git a/skills/sdw-batch/scripts/batch_queue.cjs b/skills/sdw-batch/scripts/batch_queue.cjs
index 2bfa56d..938cf82 100644
--- a/skills/sdw-batch/scripts/batch_queue.cjs
+++ b/skills/sdw-batch/scripts/batch_queue.cjs
@@ -142,29 +142,23 @@ function countSpecAcceptanceCriteria(content) {
   return (String(content || '').match(/^- AC\d+:/gm) || []).length;
 }
 
+// Spec 00176 AC4/AC6: the batch turbo count is the shared declared-target
+// count from the DAG planner (acceptance-criterion targets, ordered-step
+// deliverables, declared new files, and exact-file declarations), so batch
+// preflight and the sdw-run Step 3 guardrail always agree. Validation
+// commands, regeneration scripts, and the specification file itself count
+// only when a declaration names them; declared new files count before they
+// exist. Loaded lazily, mirroring the sdw-config resolver above.
+let declaredTargetResolver = null;
 function countNamedExistingTargetFiles(content, root) {
-  const files = new Set();
-  const consider = (raw) => {
-    let candidate = String(raw || '').trim().replace(/\\/g, '/');
-    if (!candidate) return;
-    if (candidate.includes('::')) candidate = candidate.split('::')[0];
-    else {
-      const lineMatch = candidate.match(/^(.*):(\d+)$/);
-      if (lineMatch) candidate = lineMatch[1];
+  if (!declaredTargetResolver) {
+    const dagPlanner = require('../../sdw-run/scripts/dag_planner.cjs');
+    if (!dagPlanner || typeof dagPlanner.resolveDeclaredTargetFiles !== 'function') {
+      throw new Error('dag_planner resolveDeclaredTargetFiles is unavailable; cannot count declared target files');
     }
-    candidate = candidate.replace(/^[("'`\[]+/, '').replace(/[)"'`\],.;:]+$/, '');
-    if (!candidate || path.isAbsolute(candidate) || /^[a-zA-Z]:/.test(candidate)) return;
-    if (candidate.split('/').includes('..')) return;
-    if (!candidate.includes('/') && !/^[A-Za-z0-9][A-Za-z0-9._-]*\.[A-Za-z0-9]{1,6}$/.test(candidate)) return;
-    try {
-      if (fs.statSync(path.join(root, candidate)).isFile()) files.add(candidate);
-    } catch (e) {}
-  };
-  for (const match of String(content || '').matchAll(/`([^`\n]+)`/g)) {
-    consider(match[1].trim());
-    for (const token of match[1].trim().split(/\s+/)) consider(token);
+    declaredTargetResolver = dagPlanner.resolveDeclaredTargetFiles;
   }
-  return files.size;
+  return declaredTargetResolver(content || '', { targetRoot: root || process.cwd() }).length;
 }
 
 // Batch turbo selection (spec 00142 AC14-AC17): CLI switch over the manifest
diff --git a/skills/sdw-run/scripts/artifact_writer.cjs b/skills/sdw-run/scripts/artifact_writer.cjs
index 0626702..df5dae8 100644
--- a/skills/sdw-run/scripts/artifact_writer.cjs
+++ b/skills/sdw-run/scripts/artifact_writer.cjs
@@ -185,6 +185,23 @@ function writeStep3Artifact(options) {
       md += `${(exactCoverage && exactCoverage.note) || 'n/a: no Exact files declared'}\n\n`;
     }
 
+    // Ordered-step Coverage (spec 00176 AC3)
+    const orderedCoverage = dagPlan && Array.isArray(dagPlan.orderedStepCoverage) ? dagPlan.orderedStepCoverage : [];
+    if (orderedCoverage.length > 0) {
+      md += `## Ordered-step Coverage\n\n`;
+      md += `| Step | Covering Task | Reason |\n`;
+      md += `|---|---|---|\n`;
+      for (const entry of orderedCoverage) {
+        const taskId = entry.taskId !== undefined ? entry.taskId
+          : (entry.task !== undefined ? entry.task
+            : (entry.coveredBy !== undefined ? entry.coveredBy
+              : (entry.coveringTask !== undefined ? entry.coveringTask : '-')));
+        const reason = entry.reason ? String(entry.reason).replace(/\|/g, '\\|') : '-';
+        md += `| ${entry.step !== undefined ? entry.step : (entry.stepNumber !== undefined ? entry.stepNumber : entry.number)} | ${taskId} | ${reason} |\n`;
+      }
+      md += `\n`;
+    }
+
     // Task Context Prompts
     md += `## Task Context Prompts\n\n`;
     const specNumberMatch = String(specSlug || '').match(/^(\d+)(?:-|$)/);
diff --git a/skills/sdw-run/scripts/dag_planner.cjs b/skills/sdw-run/scripts/dag_planner.cjs
index 33054a8..16da2a6 100644
--- a/skills/sdw-run/scripts/dag_planner.cjs
+++ b/skills/sdw-run/scripts/dag_planner.cjs
@@ -168,34 +168,38 @@ function isProhibitedByClause(text, tokenIndex, tokenEnd) {
 }
 
 /**
- * Declared target resolution for the turbo synthetic task (spec 00142):
- * Step 2 blueprint targets first, then explicit targets, then the paths the
- * specification itself names plus its declared new files, unioned with the
- * files acceptance criteria name outright. No slug fallback bucket is ever
- * consulted: a turbo task must fence only files the specification promised.
+ * Declared target resolution for the turbo synthetic task (spec 00142,
+ * narrowed by spec 00176 AC4): only files the specification declares as
+ * targets count: files acceptance criteria name outright, Exact-file
+ * declarations, ordered-step deliverables, and declared new files, plus any
+ * explicit caller-supplied targets. Validation-command arguments,
+ * regeneration script paths, and the specification file itself are never
+ * counted unless a declaration above names them. The Step 2 blueprint is a
+ * whole-specification scan, not a declaration, so it never seeds this set.
+ * Declared new files count before they exist; no existence check applies.
+ * No slug fallback bucket is ever consulted.
  */
 function resolveDeclaredTargetFiles(specContent, options) {
   const opts = options || {};
   const targetRoot = path.resolve(opts.targetRoot || '.');
-  let base = [];
-  if (opts.blueprint && Array.isArray(opts.blueprint.targetFiles) && opts.blueprint.targetFiles.length > 0) {
-    base = opts.blueprint.targetFiles.slice();
-  } else if (Array.isArray(opts.targetFiles) && opts.targetFiles.length > 0) {
-    base = opts.targetFiles.slice();
-  } else {
-    const namedFiles = specGrilling.extractTargetFiles(specContent || '');
-    const declaredNewFiles = readDeclaredNewFiles(opts, specContent);
-    base = [...new Set([...namedFiles, ...declaredNewFiles])];
-  }
-  const specNamedFiles = extractSpecNamedTargetFiles(specContent || '', targetRoot);
+  const text = specContent || '';
+  const slugMatch = text ? text.match(/slug:\s*([^\r\n]+)/) : null;
+  const slug = opts.slug || (slugMatch ? slugMatch[1].trim() : 'task');
   const seen = new Set();
   const resolved = [];
-  for (const file of [...base, ...specNamedFiles]) {
+  const add = (file) => {
     const normalized = String(file || '').replace(/\\/g, '/').replace(/^\.\//, '');
-    if (!normalized || seen.has(normalized)) continue;
+    if (!normalized || seen.has(normalized)) return;
     seen.add(normalized);
     resolved.push(normalized);
+  };
+  if (Array.isArray(opts.targetFiles)) opts.targetFiles.forEach(add);
+  extractSpecNamedTargetFiles(text, targetRoot).forEach(add);
+  extractExactFiles(text).forEach(add);
+  for (const step of parseOrderedSteps(text)) {
+    extractOrderedStepFiles(step, { slug, targetRoot }).targetFiles.forEach(add);
   }
+  readDeclaredNewFiles(opts, text).forEach(add);
   return resolved;
 }
 
@@ -207,6 +211,175 @@ function parseAcceptanceCriteria(specContent) {
   }));
 }
 
+// Ordered steps (spec 00176 AC1/AC2): numbered entries under an
+// `### Ordered steps` heading. A step's deliverable text travels whole into
+// the owning task brief; only the clause before `Done when:` names files a
+// worker must be fenced to edit, so validation commands in the gate clause
+// never seed a write set. Command spans (`node ...`, `npm ...`) name paths
+// to execute, not to edit, so their tokens are recorded as named but never
+// assignable.
+const ORDERED_STEP_COMMAND_STARTERS = new Set(['node', 'npm', 'npx', 'yarn', 'pnpm', 'bash', 'sh', 'git', 'gh', 'az', 'curl', 'jq']);
+
+// The site island regenerated by `scripts/build-site.cjs` lives in this
+// generated asset; a documentation step that regenerates the site must be
+// fenced to write it. It is added only beside assignable files the step
+// itself names, never invented for a command-only step.
+const SITE_ISLAND_ASSET = 'docs/index.html';
+
+function parseOrderedSteps(specContent) {
+  const steps = [];
+  let inSection = false;
+  let current = null;
+  const flush = () => {
+    if (current) steps.push({ number: current.number, text: current.lines.join(' ') });
+    current = null;
+  };
+  for (const line of String(specContent || '').split(/\r?\n/)) {
+    const heading = line.match(/^\s{0,3}#{1,6}\s+(.+?)\s*$/);
+    if (heading) {
+      flush();
+      inSection = /^ordered steps$/i.test(heading[1].trim());
+      continue;
+    }
+    if (!inSection) continue;
+    const start = line.match(/^\s{0,3}(\d+)[.)]\s+(.*)$/);
+    if (start) {
+      flush();
+      current = { number: parseInt(start[1], 10), lines: [start[2].trim()] };
+    } else if (current && line.trim()) {
+      current.lines.push(line.trim());
+    }
+  }
+  flush();
+  return steps;
+}
+
+function extractOrderedStepFiles(step, options) {
+  const opts = options || {};
+  const targetRoot = path.resolve(opts.targetRoot || '.');
+  const mainText = String(step.text || '').split(/\s+Done when:/i)[0].trim();
+  const namedFiles = new Set();
+  const targetFiles = new Set();
+  for (const match of mainText.matchAll(/`([^`\n]+)`/g)) {
+    const span = match[1].trim();
+    const tokens = span.split(/\s+/);
+    const isCommand = ORDERED_STEP_COMMAND_STARTERS.has((tokens[0] || '').toLowerCase()) || /\s--/.test(span);
+    const paths = specGrilling.extractTargetFiles(match[0]);
+    for (const filePath of paths) namedFiles.add(filePath);
+    // `extractTargetFiles` excludes command arguments and specification
+    // paths from assignable targets (spec 00176 AC5); coverage still needs
+    // every path the step names to tell an unassignable deliverable (for
+    // example a regeneration command with no editable file) from a
+    // pathless step, so record the span's path tokens as named only.
+    for (const token of tokens) {
+      const named = specGrilling.looksLikeProjectPath(token);
+      if (named) namedFiles.add(named);
+    }
+    if (isCommand) continue;
+    for (const filePath of paths) targetFiles.add(filePath);
+    // A bare root file (`FEATURES.md`) carries no slash for the path
+    // extractor; it is assignable only when the repository has that file.
+    for (const token of tokens) {
+      const candidate = token.replace(/^[("'`\[]+/, '').replace(/[)"'`\],.;:]+$/, '');
+      if (/^[A-Za-z0-9][A-Za-z0-9._-]*\.[A-Za-z0-9]{1,6}$/.test(candidate)
+        && fs.existsSync(path.join(targetRoot, candidate))) {
+        targetFiles.add(candidate);
+        namedFiles.add(candidate);
+      }
+    }
+  }
+  const ownSpecFile = opts.slug ? `.sdw/specs/${opts.slug}.md` : null;
+  if (ownSpecFile && targetFiles.has(ownSpecFile)) targetFiles.delete(ownSpecFile);
+  if (targetFiles.size > 0
+    && /regenerat/i.test(mainText)
+    && /(site|skills-data|island)/i.test(mainText)
+    && fs.existsSync(path.join(targetRoot, SITE_ISLAND_ASSET))) {
+    targetFiles.add(SITE_ISLAND_ASSET);
+  }
+  return {
+    number: step.number,
+    text: step.text,
+    mainText,
+    targetFiles: [...targetFiles],
+    namedFiles: [...namedFiles]
+  };
+}
+
+// A step refuses planning only when it promises an output deliverable
+// (regenerating, refreshing, publishing a generated artifact) yet names no
+// assignable file to edit. Pure validation steps ("Run the site tests...")
+// and steps naming no path at all keep the pre-existing plan: checks are
+// executed by gates, not fenced to a worker write set.
+function isUnassignableOrderedStep(info) {
+  if (!info || info.namedFiles.length === 0 || info.targetFiles.length > 0) return false;
+  const mainText = info.mainText || '';
+  if (/^(run|execute|verify|validate|check)\b/i.test(mainText.replace(/^\s*\*+/, ''))) return false;
+  return /\b(?:regenerat\w*|refresh\w*|rebuild\w*|publish\w*|generate\w*)\b/i.test(mainText);
+}
+
+// Ordered-step coverage (spec 00176 AC3): one entry per ordered step mapping
+// it to its covering task, or to the `unmapped-ordered-step` notice when the
+// step names no assignable file. The record rides on the Step 3 plan so judge
+// scoring and Step 7 review are never the first detectors of a dropped step.
+function normalizeCoveragePath(file) {
+  return String(file || '').replace(/\\/g, '/').replace(/^\.\//, '');
+}
+
+function orderedCoverageFromTasks(orderedStepInfos, tasks) {
+  const taskFiles = tasks.map((task) => ({
+    task,
+    files: new Set((task.targetFiles || []).map(normalizeCoveragePath))
+  }));
+  return (orderedStepInfos || []).map((info) => {
+    if (isUnassignableOrderedStep(info)) {
+      return { step: info.number, reason: 'unmapped-ordered-step', targetFiles: info.targetFiles || [], deliverable: info.text };
+    }
+    const wanted = (info.targetFiles || []).map(normalizeCoveragePath);
+    let match = wanted.length > 0
+      ? taskFiles.find((entry) => wanted.every((file) => entry.files.has(file)))
+      : null;
+    if (!match && wanted.length > 0) {
+      match = taskFiles.find((entry) => wanted.some((file) => entry.files.has(file)));
+    }
+    if (!match) {
+      const fallback = taskFiles.find((entry) => entry.task.role !== 'test_author') || taskFiles[0] || null;
+      match = fallback && wanted.length === 0 ? fallback : null;
+    }
+    if (match) {
+      return { step: info.number, taskId: match.task.id, targetFiles: info.targetFiles || [] };
+    }
+    return { step: info.number, reason: 'unmapped-ordered-step', targetFiles: info.targetFiles || [], deliverable: info.text };
+  });
+}
+
+// Coverage for the refused plan, computed before any task exists: covered
+// steps name the first acceptance-criterion unit, uncovered steps name the
+// ordered-step unit they would have received after the AC units, and an
+// unassignable step carries the refusal notice.
+function predictedOrderedCoverage(orderedStepInfos, options) {
+  const opts = options || {};
+  const assigned = opts.assignedTargetFiles || new Set();
+  const acUnitCount = opts.acUnitCount || 1;
+  const firstAcTaskId = opts.segregateTests ? 'task-1-impl' : 'task-1';
+  let uncoveredIndex = 0;
+  return (orderedStepInfos || []).map((info) => {
+    if (isUnassignableOrderedStep(info)) {
+      return { step: info.number, reason: 'unmapped-ordered-step', targetFiles: info.targetFiles || [], deliverable: info.text };
+    }
+    const wanted = (info.targetFiles || []).map(normalizeCoveragePath);
+    if (wanted.length === 0 || wanted.every((file) => assigned.has(file))) {
+      return { step: info.number, taskId: firstAcTaskId, targetFiles: info.targetFiles || [] };
+    }
+    const unitNumber = acUnitCount + uncoveredIndex + 1;
+    uncoveredIndex += 1;
+    return {
+      step: info.number,
+      taskId: opts.segregateTests ? `task-${unitNumber}-impl` : `task-${unitNumber}`,
+      targetFiles: info.targetFiles || []
+    };
+  });
+}
+
 function normalizeExactFilePath(raw) {
   const trimmed = String(raw || '').trim()
     .replace(/^[("'`\[]+/, '')
@@ -314,6 +487,8 @@ function generateDagPlan(specContent, options) {
   const acs = parseAcceptanceCriteria(specContent);
   const slugMatch = specContent ? specContent.match(/slug:\s*([^\r\n]+)/) : null;
   const slug = opts.slug || (slugMatch ? slugMatch[1].trim() : 'task');
+  const orderedStepInfos = parseOrderedSteps(specContent || '')
+    .map((step) => extractOrderedStepFiles(step, { slug, targetRoot }));
 
   const tasks = [];
 
@@ -355,7 +530,7 @@ function generateDagPlan(specContent, options) {
       // The specification's own named paths (or the files it declares new) are
       // still its promise, so a path-naming specification is planned instead of
       // being refused as pathless.
-      const namedFiles = specGrilling.extractTargetFiles(specContent || '');
+      const namedFiles = specGrilling.extractTargetFiles(specContent || '', { includeCommandSpans: true });
       defaultTargetFiles = [...new Set([...namedFiles, ...declaredNewFiles])];
     }
   }
@@ -411,6 +586,44 @@ function generateDagPlan(specContent, options) {
   const testTargetFiles = defaultTargetFiles.filter(f => isTestFile(f, testPatterns));
   const prodTargetFiles = defaultTargetFiles.filter(f => !isTestFile(f, testPatterns));
 
+  // Ordered-step coverage decision (spec 00176 AC1/AC2, fail-closed): an
+  // ordered-step deliverable naming no assignable file refuses the plan
+  // here, before any Step 4 dispatch. Deliverables naming files no
+  // acceptance-criterion unit covers get their own task unit below.
+  const normalizePlanPath = (file) => String(file || '').replace(/\\/g, '/').replace(/^\.\//, '');
+  const unassignableStep = orderedStepInfos.find((info) => isUnassignableOrderedStep(info));
+  if (unassignableStep) {
+    const acUnitCount = complexity.level === 'complex'
+      ? Math.max(3, Math.ceil(acs.length / maxAcsPerUnit), Math.ceil(prodTargetFiles.length / maxFilesPerUnit))
+      : (complexity.level === 'standard' ? 2 : 1);
+    return {
+      refused: true,
+      reason: 'unmapped-ordered-step',
+      error: `unmapped-ordered-step: ordered step ${unassignableStep.number} deliverable cannot be assigned to a DAG task unit: ${unassignableStep.text}`,
+      declaration: 'assign a concrete target file to the ordered-step deliverable or split the specification',
+      stepNumber: unassignableStep.number,
+      step: unassignableStep.number,
+      deliverable: unassignableStep.text,
+      orderedStep: { number: unassignableStep.number, text: unassignableStep.text },
+      orderedStepCoverage: predictedOrderedCoverage(orderedStepInfos, {
+        assignedTargetFiles: new Set(defaultTargetFiles.map(normalizePlanPath)),
+        acUnitCount,
+        segregateTests
+      }),
+      specSlug: slug,
+      complexity,
+      totalTasks: 0,
+      tasks: []
+    };
+  }
+  const assignedTargetFiles = new Set(defaultTargetFiles.map(normalizePlanPath));
+  const orderedStepUnits = orderedStepInfos
+    .map((info) => ({
+      ...info,
+      uncoveredFiles: info.targetFiles.filter((file) => !assignedTargetFiles.has(normalizePlanPath(file)))
+    }))
+    .filter((info) => info.uncoveredFiles.length > 0);
+
   // Complexity-gated decomposition (spec 00097 AC7-AC13, thresholds from
   // spec 00162): low emits one execution unit, standard two
   // foundation-plus-integration units, and complex at least three units
@@ -631,6 +844,35 @@ function generateDagPlan(specContent, options) {
     }
   }
 
+  // Ordered-step units follow the acceptance-criterion units in step order
+  // (spec 00176 AC1): each carries its uncovered files in the write set and
+  // the whole step text in the brief, chained after the previous task.
+  for (const [orderedIndex, info] of orderedStepUnits.entries()) {
+    const unitNumber = units.length + orderedIndex + 1;
+    const id = segregateTests ? `task-${unitNumber}-impl` : `task-${unitNumber}`;
+    const level = waveLevels.length;
+    const prompt = `You are implementing ordered step ${info.number} for "${slug}". Satisfy the ordered-step deliverable without modifying test files:\n\nOrdered-step deliverable (step ${info.number}): ${info.text}`;
+    tasks.push({
+      id,
+      ...(segregateTests ? { role: 'implementation' } : {}),
+      title: `${slug} — Ordered Step ${info.number}`,
+      description: 'Execute the ordered-step deliverable assigned to this task unit.',
+      coveredAcs: [],
+      orderedStepNumber: info.number,
+      level,
+      parallelizable: false,
+      dependencies: previousTaskId ? [previousTaskId] : [],
+      status: 'pending',
+      targetFiles: info.uncoveredFiles,
+      ...(segregateTests ? { testPatterns } : {}),
+      architecturalApproach: architecturalApproach || undefined,
+      testPlan: testPlan || undefined,
+      contextPrompt: withBlueprint(prompt)
+    });
+    waveLevels.push([id]);
+    previousTaskId = id;
+  }
+
   // File disjointness across unit pairs (spec 00097 AC15): standard units
   // share the production files, complex units slice them disjointly.
   // Execution stays sequential unless enableParallelDAG admitted a wave.
@@ -700,6 +942,7 @@ function generateDagPlan(specContent, options) {
     uncovered: uncoveredExactFiles,
     ...(exactFiles.length === 0 ? { note: 'n/a: no Exact files declared' } : {})
   };
+  const orderedStepCoverage = orderedCoverageFromTasks(orderedStepInfos, tasks);
   if (uncoveredExactFiles.length > 0) {
     return {
       refused: true,
@@ -708,6 +951,7 @@ function generateDagPlan(specContent, options) {
       declaration: 'assign each Exact path to a task write set or split the specification',
       missingExactFiles: uncoveredExactFiles,
       exactFileCoverage,
+      orderedStepCoverage,
       specSlug: slug,
       complexity,
       taskCount: units.length,
@@ -726,6 +970,7 @@ function generateDagPlan(specContent, options) {
     fileDisjointness,
     taskFileDisjointness,
     exactFileCoverage,
+    orderedStepCoverage,
     tasks
   };
 }
@@ -739,6 +984,9 @@ module.exports = {
   resolveDeclaredTargetFiles,
   extractExactFiles,
   parseAcceptanceCriteria,
+  parseOrderedSteps,
+  extractOrderedStepFiles,
+  isUnassignableOrderedStep,
   analyzeComplexity,
   DEFAULT_DAG_THRESHOLDS,
   resolveDagThresholds,
diff --git a/skills/sdw-run/scripts/sdw_run.cjs b/skills/sdw-run/scripts/sdw_run.cjs
index c680870..066bb65 100644
--- a/skills/sdw-run/scripts/sdw_run.cjs
+++ b/skills/sdw-run/scripts/sdw_run.cjs
@@ -1499,11 +1499,19 @@ function printRunDryRunPlan(context) {
 function refuseDagPlan(targetRoot, state, plan, options) {
   const isCapRefusal = plan.reason === 'cap-exceeded';
   const isExactCoverageRefusal = plan.reason === 'exact-files-uncovered';
+  const isUnmappedOrderedStepRefusal = plan.reason === 'unmapped-ordered-step';
+  const unmappedStepNumber = plan.stepNumber !== undefined ? plan.stepNumber
+    : (plan.step !== undefined ? plan.step : (plan.orderedStep && plan.orderedStep.number));
+  const unmappedDeliverable = plan.deliverable
+    || (plan.orderedStep && plan.orderedStep.text)
+    || plan.error || '';
   const detail = plan.reason === 'missing-target-file'
     ? `fallback rule "${plan.fallbackRule}" names files the repository lacks: ${plan.missingFiles.join(', ')}`
-    : (isExactCoverageRefusal
-      ? `Exact files in no task write set: ${(plan.missingExactFiles || []).join(', ')}; ${plan.declaration || 'assign each Exact path to a task write set or split the specification'}`
-      : `the specification names no implementation file and declares no new file; ${plan.declaration}`);
+    : (isUnmappedOrderedStepRefusal
+      ? `ordered step ${unmappedStepNumber} deliverable cannot be assigned to a DAG task unit: ${unmappedDeliverable}`
+      : (isExactCoverageRefusal
+        ? `Exact files in no task write set: ${(plan.missingExactFiles || []).join(', ')}; ${plan.declaration || 'assign each Exact path to a task write set or split the specification'}`
+        : `the specification names no implementation file and declares no new file; ${plan.declaration}`));
   const message = isCapRefusal
     ? (plan.error || `split-required tasks-needed=${plan.tasksNeeded} cap=5`)
     : `DAG plan refused (${plan.reason}): ${detail}.`;
@@ -1513,7 +1521,8 @@ function refuseDagPlan(targetRoot, state, plan, options) {
       console.error(`[Step 3: DAG Generation] splitProposal: ${entry.slug} acIds=${(entry.acIds || []).join(',')} files=${(entry.targetFiles || []).join(',')}`);
     }
   }
-  const step3Artifact = plan.exactFileCoverage
+  const step3Artifact = (plan.exactFileCoverage
+    || (Array.isArray(plan.orderedStepCoverage) && plan.orderedStepCoverage.length > 0))
     ? artifactWriter.writeStep3Artifact({
       targetRoot,
       specSlug: plan.specSlug || state.specSlug,
@@ -1534,6 +1543,9 @@ function refuseDagPlan(targetRoot, state, plan, options) {
   if (plan.exactFileCoverage) {
     next.exactFileCoverage = plan.exactFileCoverage;
   }
+  if (plan.orderedStepCoverage) {
+    next.orderedStepCoverage = plan.orderedStepCoverage;
+  }
   next.status = 'failed';
   stateManager.saveRunState(targetRoot, next);
   options._runResult = { runId: state.runId, status: 'failed', error: message };
@@ -2411,6 +2423,7 @@ function cmdRun(options) {
     console.log(`[Step 3: DAG Generation] Complexity: ${dagPlan.complexity.level}. Generated ${dagPlan.totalTasks} task(s).`);
     state.dagTasks = dagPlan.tasks;
     state.exactFileCoverage = dagPlan.exactFileCoverage;
+    state.orderedStepCoverage = dagPlan.orderedStepCoverage;
     state = stateManager.saveRunState(targetRoot, state);
     const step3Artifact = artifactWriter.writeStep3Artifact({
       targetRoot,
@@ -5751,7 +5764,7 @@ function cmdDagPreview(options) {
   const slugMatch = specContent.match(/slug:\s*([^\r\n]+)/);
   const slug = slugMatch ? slugMatch[1].trim() : path.basename(specAbs, path.extname(specAbs));
   const namedFiles = [...new Set([
-    ...specGrilling.extractTargetFiles(specContent),
+    ...specGrilling.extractTargetFiles(specContent, { includeCommandSpans: true }),
     ...specGrilling.extractDeclaredNewFiles(specContent)
   ])];
   // Preview must print the plan the configured run would execute, so derive
diff --git a/skills/sdw-run/scripts/spec_grilling.cjs b/skills/sdw-run/scripts/spec_grilling.cjs
index ecca4fb..c13e9ad 100644
--- a/skills/sdw-run/scripts/spec_grilling.cjs
+++ b/skills/sdw-run/scripts/spec_grilling.cjs
@@ -63,17 +63,47 @@ function looksLikeProjectPath(rawToken) {
   return normalized;
 }
 
-function extractTargetFiles(specContent) {
+// Command-like spans name paths to execute, not to edit (spec 00176 AC5).
+// The starter set mirrors the DAG planner's ordered-step command starters so
+// both classifiers agree on what a command span is.
+const COMMAND_SPAN_STARTERS = new Set(['node', 'npm', 'npx', 'yarn', 'pnpm', 'bash', 'sh', 'git', 'gh', 'az', 'curl', 'jq']);
+
+function isCommandLikeSpan(span) {
+  const trimmed = String(span || '').trim();
+  if (!trimmed) return false;
+  const firstToken = trimmed.split(/\s+/)[0].toLowerCase().replace(/^[("'`\[]+/, '');
+  return COMMAND_SPAN_STARTERS.has(firstToken) || /(^|\s)--/.test(trimmed);
+}
+
+// A specification file is read-only input, so the generic scan never seeds
+// `.sdw/specs/*.md` as a target. It counts only when an Exact-files
+// declaration names it, which the planner resolves separately.
+function isSpecFilePath(candidate) {
+  return /^\.sdw\/specs\/[^/]+\.md$/i.test(candidate);
+}
+
+/**
+ * Extracts project-relative file paths named in backticked spans or fenced
+ * blocks. Command-like spans are skipped by default (spec 00176 AC5: their
+ * arguments are executed, not edited), so declared-target consumers count
+ * only the paths a specification declares. Planning surfaces that resolve the
+ * files a step or blueprint names pass includeCommandSpans: true.
+ */
+function extractTargetFiles(specContent, options = {}) {
   if (!specContent) return [];
+  const includeCommandSpans = Boolean(options.includeCommandSpans);
   const files = new Set();
   const push = (raw) => {
     const candidate = looksLikeProjectPath(raw);
-    if (candidate) files.add(candidate);
+    if (candidate && !isSpecFilePath(candidate)) files.add(candidate);
   };
 
   // Backticked spans hold either one path or a command line that names paths.
+  // Command-like spans are skipped whole unless the planning scan asks for
+  // them: their arguments are validation or regeneration inputs.
   for (const match of specContent.matchAll(/`([^`\n]+)`/g)) {
     const span = match[1].trim();
+    if (!includeCommandSpans && isCommandLikeSpan(span)) continue;
     push(span);
     for (const token of span.split(/\s+/)) push(token);
   }
@@ -197,7 +227,7 @@ function generateRefinementBlueprint(specContent, options = {}) {
   // pathless specification resolves no target file here: the planner falls back
   // to a verified bucket or refuses, and never synthesizes `skills/<slug>/...`
   // from the slug.
-  let targetFiles = options.targetFiles || extractTargetFiles(specContent);
+  let targetFiles = options.targetFiles || extractTargetFiles(specContent, { includeCommandSpans: true });
   if (!targetFiles || targetFiles.length === 0) {
     targetFiles = extractDeclaredNewFiles(specContent);
   }
@@ -285,5 +315,6 @@ module.exports = {
   generateRefinementBlueprint,
   extractDeclaredNewFiles,
   extractTargetFiles,
-  loadProjectInstructions
+  loadProjectInstructions,
+  looksLikeProjectPath
 };
diff --git a/tests/sdw_batch_turbo.test.cjs b/tests/sdw_batch_turbo.test.cjs
index dbfc26f..4a9a0c7 100644
--- a/tests/sdw_batch_turbo.test.cjs
+++ b/tests/sdw_batch_turbo.test.cjs
@@ -85,7 +85,10 @@ test('AC14-AC17: resolveBatchTurboDecision applies CLI over snapshot over absent
   try {
     fs.writeFileSync(path.join(root, 'target-a.cjs'), '// a\n');
     fs.writeFileSync(path.join(root, 'target-b.md'), '# b\n');
-    const small = writeSpec(root, '00001-small.md', '00001-small', 3, 'Targets: `target-a.cjs` and `target-b.md`.');
+    // 00176 AC4: targets must be declared, so the fixture names them as Exact
+    // files rather than in a free-text `Targets:` line. The count and mode
+    // assertions below stay unchanged.
+    const small = writeSpec(root, '00001-small.md', '00001-small', 3, 'Exact files and symbols: `target-a.cjs`, `target-b.md`.');
     const big = writeSpec(root, '00002-big.md', '00002-big', 16);
     const config = { root };
 
@@ -794,3 +797,391 @@ test('00171 CR-001 end-to-end: a legacy manifest without limit fields delegates
     fs.rmSync(root, { recursive: true, force: true });
   }
 });
+
+// ---------------------------------------------------------------------------
+// 00176 AC4: the turbo auto target-file count includes only declared files
+// (acceptance-criterion targets, ordered-step deliverables, declared new files,
+// and exact-file declarations). Validation-command arguments, regeneration
+// scripts and the specification file itself do not count unless declared.
+// ---------------------------------------------------------------------------
+
+const DECLARED_TARGET_PATHS = [
+  'skills/widget/scripts/widget.cjs',
+  'tests/widget.test.cjs',
+  'docs/index.html',
+  'scripts/build-site.cjs',
+  'skills/sdw-rules/scripts/sdw_rules.cjs',
+  'tests/sdw_site.test.cjs',
+  'tests/sdw_site_interactions.test.cjs',
+  'skills/sdw-spec/scripts/validate_spec.cjs'
+];
+
+function writeDeclaredTargetSpec(root, options = {}) {
+  const slug = options.slug || '00175-shape';
+  const specsDir = path.join(root, '.sdw', 'specs');
+  fs.mkdirSync(specsDir, { recursive: true });
+  for (const file of DECLARED_TARGET_PATHS) {
+    const absolute = path.join(root, file);
+    fs.mkdirSync(path.dirname(absolute), { recursive: true });
+    fs.writeFileSync(absolute, `// fixture ${file}\n`, 'utf8');
+  }
+  const acs = options.acs || [
+    '- AC1: The system shall add `fetchWidget` in `skills/widget/scripts/widget.cjs`.',
+    '- AC2: The system shall add exact-text tests in `tests/widget.test.cjs`.',
+    '- AC3: The system shall keep the explicit-body path unchanged.',
+    '- AC4: The system shall preserve the turbo disclosure.',
+    '- AC5: The system shall bound the delivery summary.',
+    '- AC6: The system shall preserve a caller-supplied body.'
+  ];
+  const orderedSteps = options.orderedSteps === undefined ? [
+    '5. **Document the contract.** Update `docs/index.html` to describe the widget contract,',
+    '   regenerate the skills-data island with `node scripts/build-site.cjs`, and run the site tests.',
+    '   Done when: `node scripts/build-site.cjs` succeeds and',
+    '   `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs` passes.'
+  ] : options.orderedSteps;
+  const exactLine = options.exactLine === undefined
+    ? 'Exact files and symbols: `skills/widget/scripts/widget.cjs`, `tests/widget.test.cjs`.'
+    : options.exactLine;
+  const newFileLine = options.newFile === undefined
+    ? '- `skills/widget/references/widget.md`'
+    : options.newFile;
+  const lines = [
+    '---',
+    `slug: ${slug}`,
+    'title: "declared target count fixture"',
+    '---',
+    '# declared target count fixture',
+    '',
+    '## Implementation Plan',
+    '',
+    '### Ordered steps',
+    '',
+    ...orderedSteps,
+    '',
+    '### Acceptance Criteria',
+    ...acs,
+    '',
+    exactLine,
+    '',
+    '## New files',
+    '',
+    newFileLine,
+    '',
+    '### Validation commands',
+    '',
+    '- `node scripts/build-site.cjs`',
+    '- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`',
+    '- `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs`',
+    `- \`node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/${slug}.md\``,
+    ''
+  ];
+  const spec = path.join(specsDir, `${slug}.md`);
+  fs.writeFileSync(spec, lines.join('\n'), 'utf8');
+  return spec;
+}
+
+function autoDecision(root, spec, policy = { turboBatch: 'auto', turboBatchPresent: true }) {
+  return queue.resolveBatchTurboDecision({
+    config: { root },
+    manifest: { policy },
+    item: { spec: path.relative(root, spec) }
+  });
+}
+
+test('00176 AC4: declared targets count as four and a spec-00175 shape stays turbo under the default 6', () => {
+  const root = setupRoot();
+  try {
+    const spec = writeDeclaredTargetSpec(root);
+    const content = fs.readFileSync(spec, 'utf8');
+    const decision = autoDecision(root, spec);
+
+    assert.equal(decision.acCount, 6);
+    assert.equal(
+      decision.targetFileCount,
+      4,
+      'exactly the two AC/exact files, the ordered-step doc, and the declared new file count'
+    );
+    assert.equal(decision.mode, 'turbo', 'validation commands and scripts do not inflate the count past 6');
+    assert.equal(decision.basis, 'config-auto');
+    assert.equal(content.includes('`node scripts/build-site.cjs`'), true, 'fixture still names the regeneration script');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00176 AC4 negative: command, script and spec paths with no declarations count as exactly zero', () => {
+  const root = setupRoot();
+  try {
+    const spec = writeDeclaredTargetSpec(root, {
+      slug: 'validation-only',
+      acs: [
+        '- AC1: The system shall preserve the first behaviour.',
+        '- AC2: The system shall preserve the second behaviour.',
+        '- AC3: The system shall preserve the third behaviour.'
+      ],
+      orderedSteps: [],
+      exactLine: '',
+      newFile: ''
+    });
+    const decision = autoDecision(root, spec);
+
+    assert.equal(decision.acCount, 3);
+    assert.equal(decision.targetFileCount, 0, 'no declared target file exists in this specification');
+    assert.equal(decision.mode, 'turbo');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00176 AC4: a declared new file counts before it exists', () => {
+  const root = setupRoot();
+  try {
+    const spec = writeDeclaredTargetSpec(root, {
+      slug: 'declared-new-file',
+      acs: [
+        '- AC1: The system shall preserve the first behaviour.',
+        '- AC2: The system shall preserve the second behaviour.'
+      ],
+      orderedSteps: [],
+      exactLine: ''
+    });
+    const declared = path.join(root, 'skills/widget/references/widget.md');
+    assert.equal(fs.existsSync(declared), false, 'the declared new file is absent on disk');
+    assert.equal(autoDecision(root, spec).targetFileCount, 1, 'the declared new file is counted entirely');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00176 AC4: spec 00175 stays turbo-eligible at default limits despite its validation paths', () => {
+  const spec = path.join(
+    path.resolve(__dirname, '..'),
+    '.sdw/specs/00175-us-265-feat-sdw-ship-pr-include-a-spec.md'
+  );
+  const content = fs.readFileSync(spec, 'utf8');
+  const decision = queue.resolveBatchTurboDecision({
+    config: { root: path.resolve(__dirname, '..') },
+    manifest: { policy: { turboBatch: 'auto', turboBatchPresent: true } },
+    item: { spec: path.relative(path.resolve(__dirname, '..'), spec) }
+  });
+  assert.equal(decision.acCount, 6);
+  assert.ok(decision.targetFileCount <= 6, 'declared targets fit the default target-file guardrail');
+  assert.ok(decision.targetFileCount < 9, 'validation commands, scripts and the spec path are not counted');
+  assert.equal(decision.mode, 'turbo', 'the one-script-plus-one-test-shaped item stays on the turbo path');
+  assert.equal(content.includes('`node scripts/build-site.cjs`'), true, 'the producer still names regeneration in validation');
+});
+
+// ---------------------------------------------------------------------------
+// 00176 AC5 (Task 3): the turbo auto count excludes validation-command
+// arguments, regeneration script paths, and the specification file itself
+// unless a declaration names them. These paths are created on disk and named
+// inside acceptance criteria, so a whole-spec backtick scan would count them;
+// the declared count must be exactly zero (or exactly the declared subset).
+// TDD-red for the task-3-impl-owned extraction behavior.
+// ---------------------------------------------------------------------------
+
+const AC5_COMMAND_PATHS = [
+  'tests/sdw_site.test.cjs',
+  'scripts/build-site.cjs',
+  '.sdw/specs/ac5-command-paths.md'
+];
+
+function writeAcCommandSpec(root, options = {}) {
+  const slug = options.slug || 'ac5-command-paths';
+  const spec = writeDeclaredTargetSpec(root, {
+    slug,
+    acs: [
+      '- AC1: The system shall validate with `node --test tests/sdw_site.test.cjs` and keep behaviour.',
+      '- AC2: The system shall regenerate with `node scripts/build-site.cjs`.',
+      `- AC3: The system shall preserve the source at \`.sdw/specs/${slug}.md\`.`
+    ],
+    orderedSteps: [],
+    exactLine: options.exactLine === undefined ? '' : options.exactLine,
+    newFile: ''
+  });
+  return spec;
+}
+
+test('00176 AC5: command arguments, regeneration scripts and the spec path named in ACs count as exactly zero', () => {
+  const root = setupRoot();
+  try {
+    const spec = writeAcCommandSpec(root);
+    const content = fs.readFileSync(spec, 'utf8');
+    for (const file of AC5_COMMAND_PATHS) {
+      assert.equal(fs.existsSync(path.join(root, file)), true, `${file} exists, so exclusion is not a missing file`);
+      assert.equal(content.includes(file), true, `fixture names ${file}`);
+    }
+    const decision = autoDecision(root, spec);
+    assert.equal(decision.targetFileCount, 0, 'none of the command, script, or spec paths is a declared target');
+    assert.equal(decision.mode, 'turbo', 'the empty declared count stays turbo-eligible');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00176 AC5: command/script paths count only when declared, and the spec path stays excluded unless declared', () => {
+  const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
+  const cases = [
+    {
+      slug: 'ac5-declared-scripts',
+      exactLine: 'Exact files and symbols: `scripts/build-site.cjs`, `tests/sdw_site.test.cjs`.',
+      expected: ['scripts/build-site.cjs', 'tests/sdw_site.test.cjs']
+    },
+    {
+      slug: 'ac5-declared-spec',
+      exactLine: 'Exact files and symbols: `.sdw/specs/ac5-declared-spec.md`.',
+      expected: ['.sdw/specs/ac5-declared-spec.md']
+    }
+  ];
+  for (const scenario of cases) {
+    const root = setupRoot();
+    try {
+      const spec = writeAcCommandSpec(root, { slug: scenario.slug, exactLine: scenario.exactLine });
+      const resolved = dagPlanner.resolveDeclaredTargetFiles(fs.readFileSync(spec, 'utf8'), {
+        targetRoot: root,
+        slug: scenario.slug
+      });
+      assert.deepEqual(
+        [...resolved].sort(),
+        [...scenario.expected].sort(),
+        'only the declared subset counts; command and spec paths are otherwise excluded'
+      );
+      const decision = autoDecision(root, spec);
+      assert.equal(decision.targetFileCount, scenario.expected.length, 'the batch count matches the declared subset exactly');
+      assert.equal(decision.mode, 'turbo', 'the declared subset stays under the default 6-file guardrail');
+    } finally {
+      fs.rmSync(root, { recursive: true, force: true });
+    }
+  }
+});
+
+// ---------------------------------------------------------------------------
+// 00176 AC7: a multi-subsystem specification whose declared targets exceed
+// turboGuardrailMaxTargetFiles keeps the item on the full path under turbo auto.
+// AC8: the spec-00175 shape (one script plus one test, six ACs, validation
+// commands naming site tests and scripts) stays turbo-eligible at default
+// limits. These fixtures declare targets through exact-file lines so the count
+// is driven by declarations, not by whole-spec backtick scans.
+// ---------------------------------------------------------------------------
+
+function writeMultiSubsystemSpec(root, declaredCount, options = {}) {
+  const slug = options.slug || '00001-multi-subsystem';
+  const specsDir = path.join(root, '.sdw', 'specs');
+  fs.mkdirSync(specsDir, { recursive: true });
+  const files = Array.from({ length: declaredCount }, (_, i) => `src/subsystem-${i + 1}.cjs`);
+  for (const file of files) {
+    const absolute = path.join(root, file);
+    fs.mkdirSync(path.dirname(absolute), { recursive: true });
+    fs.writeFileSync(absolute, `// fixture ${file}\n`, 'utf8');
+  }
+  const acs = Array.from(
+    { length: options.acCount || 4 },
+    (_, i) => `- AC${i + 1}: The system shall handle subsystem case ${i + 1}.`
+  );
+  const exactLine = 'Exact files and symbols: ' + files.map((file) => `\`${file}\``).join(', ') + '.';
+  const spec = path.join(specsDir, `${slug}.md`);
+  fs.writeFileSync(spec, [
+    '---',
+    `slug: ${slug}`,
+    '---',
+    `# ${slug}`,
+    '',
+    'Fixture specification for a multi-subsystem change.',
+    '',
+    '## Implementation Plan',
+    '',
+    '### Acceptance Criteria',
+    ...acs,
+    '',
+    exactLine,
+    ''
+  ].join('\n'), 'utf8');
+  return spec;
+}
+
+test('00176 AC7: an over-limit multi-subsystem spec stays full under turbo auto', () => {
+  const root = setupRoot();
+  try {
+    const spec = writeMultiSubsystemSpec(root, 7);
+    const decision = autoDecision(root, spec);
+    assert.equal(decision.acCount, 4);
+    assert.equal(decision.acLimit, 15, 'default AC guardrail limit');
+    assert.equal(decision.targetFileCount, 7, 'all seven declared subsystem files count');
+    assert.equal(decision.targetFileLimit, 6, 'default target-file guardrail limit');
+    assert.equal(decision.mode, 'full', 'an over-limit auto item keeps the full path');
+    assert.equal(decision.basis, 'config-auto');
+    assert.equal(decision.forced, false, 'the full decision is not a forced path');
+    assert.equal(decision.auto, true);
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00176 AC7: the exact 6-file boundary stays turbo while 7 goes full', () => {
+  const root = setupRoot();
+  try {
+    const atLimit = writeMultiSubsystemSpec(root, 6, { slug: '00001-at-limit' });
+    const overLimit = writeMultiSubsystemSpec(root, 7, { slug: '00002-over-limit' });
+    const at = autoDecision(root, atLimit);
+    const over = autoDecision(root, overLimit);
+    assert.equal(at.targetFileCount, 6);
+    assert.equal(at.mode, 'turbo', 'exactly six declared files fit the default guardrail');
+    assert.equal(over.targetFileCount, 7);
+    assert.equal(over.mode, 'full', 'seven declared files exceed it');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00176 AC7: a raised target limit admits the over-limit spec under auto while forced paths still turbo', () => {
+  const root = setupRoot();
+  try {
+    const spec = writeMultiSubsystemSpec(root, 7);
+    const raised = queue.resolveBatchTurboDecision({
+      config: { root },
+      manifest: { policy: { turboBatch: 'auto', turboBatchPresent: true, targetFileLimit: 9, acLimit: 15 } },
+      item: { spec: path.relative(root, spec) }
+    });
+    assert.equal(raised.targetFileCount, 7);
+    assert.equal(raised.targetFileLimit, 9);
+    assert.equal(raised.mode, 'turbo', 'a raised declared target limit admits the same spec under auto');
+    const forced = queue.resolveBatchTurboDecision({
+      config: { root },
+      manifest: { policy: { turboBatch: 'on', turboBatchPresent: true } },
+      item: { spec: path.relative(root, spec) }
+    });
+    assert.equal(forced.mode, 'turbo', 'a forced path bypasses the guardrail');
+    assert.equal(forced.forced, true);
+    assert.equal(forced.basis, 'config-on');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00176 AC8: a one-script-plus-one-test 6-AC spec with site-test validation commands stays turbo', () => {
+  const root = setupRoot();
+  try {
+    const spec = writeDeclaredTargetSpec(root, {
+      slug: '00175-one-script-one-test',
+      orderedSteps: [],
+      exactLine: 'Exact files and symbols: `skills/widget/scripts/widget.cjs`, `tests/widget.test.cjs`.',
+      newFile: ''
+    });
+    const content = fs.readFileSync(spec, 'utf8');
+    assert.equal(queue.countSpecAcceptanceCriteria(content), 6, 'the pinned shape has six criteria');
+    for (const named of [
+      'tests/sdw_site.test.cjs',
+      'tests/sdw_site_interactions.test.cjs',
+      'scripts/build-site.cjs'
+    ]) {
+      assert.equal(content.includes(named), true, `validation commands name ${named}`);
+    }
+    const decision = autoDecision(root, spec);
+    assert.equal(decision.acCount, 6);
+    assert.equal(decision.targetFileCount, 2, 'only the one script and one test are declared targets');
+    assert.equal(decision.mode, 'turbo', 'the spec-00175 shape stays under the default guardrail');
+    assert.equal(decision.basis, 'config-auto');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
diff --git a/tests/sdw_dag_ordered_steps.test.cjs b/tests/sdw_dag_ordered_steps.test.cjs
new file mode 100644
index 0000000..52d072a
--- /dev/null
+++ b/tests/sdw_dag_ordered_steps.test.cjs
@@ -0,0 +1,543 @@
+'use strict';
+
+// Spec 00176 (issue 266): Step 3 DAG planning must account for ordered-step
+// deliverables. An ordered step that names concrete files no acceptance
+// criterion mentions still gets a task unit that owns those files and the
+// step text. A deliverable that cannot be assigned to any task write set fails
+// Step 3 with an `unmapped-ordered-step` refusal naming the step and the
+// deliverable, instead of being silently dropped until judge or review.
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const fs = require('fs');
+const path = require('path');
+const os = require('os');
+const { execSync } = require('child_process');
+
+const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
+const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
+const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
+const { installJudgeEnv } = require('./fixtures/judge_env.cjs');
+
+installJudgeEnv();
+
+const REPO_ROOT = path.resolve(__dirname, '..');
+const SPEC_00175 = path.join(
+  REPO_ROOT,
+  '.sdw/specs/00175-us-265-feat-sdw-ship-pr-include-a-spec.md'
+);
+
+function buildSpec(criteria, orderedSteps, options = {}) {
+  return [
+    '---',
+    `slug: ${options.slug || '00999-ordered-step-widget'}`,
+    'title: "ordered-step widget"',
+    '---',
+    '# Specification',
+    '',
+    '## Description',
+    'Exercises ordered-step DAG mapping.',
+    '',
+    '### Ordered steps',
+    '',
+    ...orderedSteps,
+    '',
+    '## Acceptance Criteria',
+    ...criteria,
+    ''
+  ].join('\n');
+}
+
+function planFor(content, options = {}) {
+  return dagPlanner.generateDagPlan(content, {
+    slug: '00999-ordered-step-widget',
+    targetRoot: REPO_ROOT,
+    segregateTests: false,
+    ...options
+  });
+}
+
+function taskOwning(plan, files) {
+  return plan.tasks.find((task) => files.every((file) => (task.targetFiles || []).includes(file)));
+}
+
+function serialized(value) {
+  return JSON.stringify(value, (key, item) => (item === undefined ? null : item));
+}
+
+// AC1: an ordered-step documentation deliverable that no AC names must reach a
+// task write set before Step 4 dispatch. The blueprint names only the
+// production file, so the docs can reach the plan only through ordered-step
+// mapping.
+test('AC1: an uncovered ordered-step documentation deliverable gets a task unit owning its files', () => {
+  const content = buildSpec(
+    [
+      '- AC1: The system shall add `fetchWidget` in `skills/widget/scripts/widget.cjs`.',
+      '- AC2: The system shall keep the widget counter stable.'
+    ],
+    [
+      '1. **Wire the helper.** Extend `skills/widget/scripts/widget.cjs` with `fetchWidget`.',
+      '   Done when: the helper is callable.',
+      '2. **Document the helper.** Update `docs/index.html` and',
+      '   `skills/sdw-batch/references/batch_protocol.md` to describe the widget reference page;',
+      '   regenerate the site.',
+      '   Done when: the generated site reflects the helper.'
+    ]
+  );
+
+  const plan = planFor(content, {
+    blueprint: { targetFiles: ['skills/widget/scripts/widget.cjs'] }
+  });
+
+  assert.notEqual(plan.refused, true, 'plan is not refused');
+  const docTask = taskOwning(plan, ['docs/index.html', 'skills/sdw-batch/references/batch_protocol.md']);
+  assert.ok(docTask, 'a task unit owns both ordered-step documentation files');
+});
+
+// AC1: assigning the files alone is not enough; the ordered-step deliverable
+// text must travel in the task brief so Step 4 knows what to deliver.
+test('AC1: the task brief carries the ordered-step deliverable text', () => {
+  const content = buildSpec(
+    [
+      '- AC1: The system shall add `fetchWidget` in `skills/widget/scripts/widget.cjs`.',
+      '- AC2: The system shall keep the widget counter stable.'
+    ],
+    [
+      '1. **Wire the helper.** Extend `skills/widget/scripts/widget.cjs` with `fetchWidget`.',
+      '   Done when: the helper is callable.',
+      '2. **Document the helper.** Update `docs/index.html` and',
+      '   `skills/sdw-batch/references/batch_protocol.md` to describe the widget reference page;',
+      '   regenerate the site.',
+      '   Done when: the generated site reflects the helper.'
+    ]
+  );
+
+  const plan = planFor(content, {
+    blueprint: { targetFiles: ['skills/widget/scripts/widget.cjs'] }
+  });
+
+  assert.notEqual(plan.refused, true, 'plan is not refused');
+  const docTask = taskOwning(plan, ['docs/index.html', 'skills/sdw-batch/references/batch_protocol.md']);
+  assert.ok(docTask, 'a task unit owns the ordered-step documentation files');
+  assert.match(
+    serialized(docTask),
+    /widget reference page/,
+    'the ordered-step deliverable text is carried in the task brief'
+  );
+});
+
+// AC1 regression from the named producer: spec 00175 step 5 names protocol and
+// site files that none of its acceptance criteria names. Those files must not
+// vanish from the plan.
+test('AC1: spec 00175 ordered step 5 documentation files are assigned to a task', () => {
+  const content = fs.readFileSync(SPEC_00175, 'utf8');
+  const plan = planFor(content, {
+    slug: '00175-us-265-feat-sdw-ship-pr-include-a-spec',
+    blueprint: { targetFiles: ['skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs'] }
+  });
+
+  assert.notEqual(plan.refused, true, 'spec 00175 plan is not refused');
+  const docTask = taskOwning(plan, [
+    'skills/sdw-ship-pr/references/ship_protocol.md',
+    'docs/index.html'
+  ]);
+  assert.ok(docTask, 'step 5 protocol and site files are assigned to a task unit');
+});
+
+// AC2: an ordered-step deliverable whose only named path is a regeneration
+// script is excluded from assignable targets, so it cannot enter any task
+// write set. Step 3 must refuse with `unmapped-ordered-step` and name both the
+// step number and the deliverable.
+test('AC2: an unassignable ordered-step deliverable refuses Step 3 with unmapped-ordered-step', () => {
+  const content = buildSpec(
+    [
+      '- AC1: The system shall add `fetchWidget` in `skills/widget/scripts/widget.cjs`.',
+      '- AC2: The system shall keep the widget counter stable.'
+    ],
+    [
+      '1. **Wire the helper.** Extend `skills/widget/scripts/widget.cjs` with `fetchWidget`.',
+      '   Done when: the helper is callable.',
+      '2. **Preserve the contract.** Keep the early return unchanged.',
+      '   Done when: the existing tests pass.',
+      '3. **Regenerate the site island.** Run `node scripts/build-site.cjs` to refresh the',
+      '   skills-data island for the operator; no other file is changed.',
+      '   Done when: the island reflects the helper.'
+    ]
+  );
+
+  const plan = planFor(content, {
+    blueprint: { targetFiles: ['skills/widget/scripts/widget.cjs'] }
+  });
+
+  assert.equal(plan.refused, true, 'Step 3 refuses the plan');
+  assert.equal(plan.reason, 'unmapped-ordered-step', 'refusal reason is explicit');
+  assert.deepEqual(plan.tasks, [], 'no Step 4 task is dispatched on refusal');
+  const notice = serialized(plan);
+  assert.match(notice, /step/i, 'notice names a step');
+  assert.match(notice, /\b3\b/, 'notice names the step number');
+  assert.match(notice, /skills-data island/, 'notice names the deliverable');
+});
+
+// AC2 adversarial sequence: a refused Step 3 must re-plan from the read-only
+// specification after the deliverable gains an assignable file, and the
+// corrected plan must own that file.
+test('AC2 sequence: a corrected ordered-step deliverable re-plans and is covered', () => {
+  const criteria = [
+    '- AC1: The system shall add `fetchWidget` in `skills/widget/scripts/widget.cjs`.',
+    '- AC2: The system shall keep the widget counter stable.'
+  ];
+  const before = buildSpec(criteria, [
+    '1. **Publish the report.** Run `node scripts/build-site.cjs` to refresh the',
+    '   skills-data island for the operator; no other file is changed.',
+    '   Done when: the island reflects the helper.'
+  ]);
+  const refused = planFor(before, {
+    blueprint: { targetFiles: ['skills/widget/scripts/widget.cjs'] }
+  });
+  assert.equal(refused.refused, true, 'first attempt refuses');
+  assert.equal(refused.reason, 'unmapped-ordered-step');
+
+  const after = buildSpec(criteria, [
+    '1. **Publish the report.** Update `docs/index.html` to record the widget',
+    '   reference page for the operator.',
+    '   Done when: the report is published.'
+  ]);
+  const planned = planFor(after, {
+    blueprint: { targetFiles: ['skills/widget/scripts/widget.cjs'] }
+  });
+  assert.notEqual(planned.refused, true, 'corrected specification plans');
+  assert.ok(taskOwning(planned, ['docs/index.html']), 'corrected deliverable is covered by a task');
+});
+
+// ---------------------------------------------------------------------------
+// AC3: Step 3 plan output records ordered-step coverage (spec 00176).
+//
+// The coverage field name is an implementation choice, so these tests locate
+// the record structurally: an array of per-step entries where each entry has a
+// step number and either a covering task id or a refusal reason. The record is
+// asserted on the planner plan, on the refusal plan, and on the Step 3 state
+// output so judge scoring or Step 7 review are not the first detectors.
+// ---------------------------------------------------------------------------
+
+const COVERAGE_DISPOSITION_KEYS = ['task', 'taskId', 'coveredBy', 'coveringTask', 'tasks', 'reason', 'status', 'refusal', 'notice'];
+
+function looksLikeCoverageEntry(entry) {
+  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return false;
+  const stepValue = entry.step !== undefined ? entry.step
+    : entry.stepNumber !== undefined ? entry.stepNumber
+    : entry.number !== undefined ? entry.number
+    : entry.orderedStep;
+  const hasStep = typeof stepValue === 'number'
+    || (stepValue && typeof stepValue === 'object' && typeof stepValue.number === 'number');
+  const hasDisposition = COVERAGE_DISPOSITION_KEYS.some(
+    (key) => entry[key] !== undefined && entry[key] !== null
+  );
+  return hasStep && hasDisposition;
+}
+
+function coverageEntriesOf(carrier) {
+  const found = [];
+  const seen = new WeakSet();
+  const visit = (value, key) => {
+    if (!value || typeof value !== 'object' || seen.has(value)) return;
+    seen.add(value);
+    if (Array.isArray(value)) {
+      if (value.length > 0 && value.every(looksLikeCoverageEntry)) found.push({ key, entries: value });
+      for (const item of value) visit(item, key);
+      return;
+    }
+    for (const [childKey, child] of Object.entries(value)) visit(child, childKey);
+  };
+  visit(carrier, null);
+  return found;
+}
+
+function stepNumberOf(entry) {
+  const value = entry.step !== undefined ? entry.step
+    : entry.stepNumber !== undefined ? entry.stepNumber
+    : entry.number !== undefined ? entry.number
+    : entry.orderedStep;
+  return typeof value === 'number' ? value : (value && value.number);
+}
+
+function dispositionOf(entry) {
+  const task = entry.task !== undefined ? entry.task
+    : entry.taskId !== undefined ? entry.taskId
+    : entry.coveredBy !== undefined ? entry.coveredBy
+    : entry.coveringTask !== undefined ? entry.coveringTask
+    : (Array.isArray(entry.tasks) && entry.tasks.length > 0 ? entry.tasks[0] : undefined);
+  if (task !== undefined && task !== null) return { kind: 'task', id: String(task) };
+  const reason = entry.reason !== undefined ? entry.reason
+    : entry.refusal !== undefined ? entry.refusal
+    : entry.notice !== undefined ? entry.notice
+    : entry.status;
+  return { kind: 'notice', reason: String(reason === undefined ? '' : reason) };
+}
+
+function coverageWithSteps(carrier, count) {
+  const candidates = coverageEntriesOf(carrier)
+    .map(({ entries }) => entries)
+    .filter((entries) => entries.length === count);
+  assert.ok(candidates.length > 0, `carrier records one coverage entry per ordered step (${count})`);
+  return candidates[0];
+}
+
+// AC3: every ordered step maps to a covering task, including the uncovered
+// documentation step that earns its own unit. No step is silently dropped.
+test('AC3: the Step 3 plan records coverage for every ordered step with its covering task', () => {
+  const content = buildSpec(
+    [
+      '- AC1: The system shall add `fetchWidget` in `skills/widget/scripts/widget.cjs`.',
+      '- AC2: The system shall keep the widget counter stable.'
+    ],
+    [
+      '1. **Wire the helper.** Extend `skills/widget/scripts/widget.cjs` with `fetchWidget`.',
+      '   Done when: the helper is callable.',
+      '2. **Document the helper.** Update `docs/index.html` and',
+      '   `skills/sdw-batch/references/batch_protocol.md` to describe the widget reference page.',
+      '   Done when: the generated site reflects the helper.',
+      '3. **Record the decision.** Update `FEATURES.md` with the widget reference page note.',
+      '   Done when: the feature list names the helper.'
+    ]
+  );
+
+  const plan = planFor(content, {
+    blueprint: { targetFiles: ['skills/widget/scripts/widget.cjs'] }
+  });
+
+  assert.notEqual(plan.refused, true, 'plan is not refused');
+  const coverage = coverageWithSteps(plan, 3);
+  assert.deepEqual(coverage.map(stepNumberOf), [1, 2, 3], 'coverage follows ordered-step order');
+
+  const expectedFiles = [
+    ['skills/widget/scripts/widget.cjs'],
+    ['docs/index.html', 'skills/sdw-batch/references/batch_protocol.md'],
+    ['FEATURES.md']
+  ];
+  for (const [index, files] of expectedFiles.entries()) {
+    const disposition = dispositionOf(coverage[index]);
+    assert.equal(disposition.kind, 'task', `step ${index + 1} maps to a covering task`);
+    const task = plan.tasks.find((candidate) => candidate.id === disposition.id);
+    assert.ok(task, `step ${index + 1} names a task present in the plan`);
+    for (const file of files) {
+      assert.ok((task.targetFiles || []).includes(file), `covering task ${task.id} owns ${file}`);
+    }
+  }
+});
+
+// AC3 adversarial path: the coverage record must still enumerate every ordered
+// step when one of them is unassignable, mapping that step to the
+// `unmapped-ordered-step` notice instead of only exposing a single reason.
+test('AC3: an unmapped-ordered-step refusal still records coverage for every ordered step', () => {
+  const content = buildSpec(
+    [
+      '- AC1: The system shall add `fetchWidget` in `skills/widget/scripts/widget.cjs`.',
+      '- AC2: The system shall keep the widget counter stable.'
+    ],
+    [
+      '1. **Wire the helper.** Extend `skills/widget/scripts/widget.cjs` with `fetchWidget`.',
+      '   Done when: the helper is callable.',
+      '2. **Document the helper.** Update `docs/index.html` to describe the widget reference page.',
+      '   Done when: the generated site reflects the helper.',
+      '3. **Regenerate the site island.** Run `node scripts/build-site.cjs` to refresh the',
+      '   skills-data island for the operator; no other file is changed.',
+      '   Done when: the island reflects the helper.'
+    ]
+  );
+
+  const plan = planFor(content, {
+    blueprint: { targetFiles: ['skills/widget/scripts/widget.cjs'] }
+  });
+
+  assert.equal(plan.refused, true, 'Step 3 refuses the plan');
+  assert.equal(plan.reason, 'unmapped-ordered-step', 'refusal reason is explicit');
+  const coverage = coverageWithSteps(plan, 3);
+  assert.deepEqual(coverage.map(stepNumberOf), [1, 2, 3], 'coverage names all three steps');
+  assert.equal(dispositionOf(coverage[0]).kind, 'task', 'step 1 maps to a task');
+  assert.equal(dispositionOf(coverage[1]).kind, 'task', 'step 2 maps to a task');
+  const refused = dispositionOf(coverage[2]);
+  assert.equal(refused.kind, 'notice', 'step 3 maps to a refusal notice');
+  assert.match(refused.reason, /unmapped-ordered-step/, 'the notice is the unmapped-ordered-step reason');
+});
+
+// A canonical-format spec (H1 matches the frontmatter title and exactly one
+// `## Implementation Plan` heading) for the full cmdRun consumer tests.
+function fullRunSpec(slug, criteria, orderedSteps) {
+  const title = `Ordered step widget ${slug}`;
+  return [
+    '---',
+    'id: "999"',
+    `slug: ${slug}`,
+    `title: "${title}"`,
+    'type: feature',
+    'status: ready-to-implement',
+    'specDate: 2026-12-16',
+    '---',
+    `# ${title}`,
+    '',
+    'Goal: Exercise ordered-step coverage in the Step 3 plan output.',
+    'Why: Coverage must surface before judge scoring and Step 7 review.',
+    'User-visible change: Uncovered ordered steps stop at Step 3.',
+    'Scope: This fixture.',
+    'Out of scope: Legacy spec formats.',
+    'Human-owned decisions: Canonical format only.',
+    '',
+    '## Implementation Plan',
+    '',
+    '### Ordered steps',
+    '',
+    ...orderedSteps,
+    '',
+    '### Acceptance Criteria',
+    '',
+    ...criteria,
+    '',
+    '## Invariants & Edge Cases',
+    '',
+    '- Producers: this fixture.',
+    '- Consumers: the Step 3 plan output.',
+    '- Ordering keys: ordered-step order.',
+    '- Legacy data: none.',
+    '- Multi-attempt and failure-after-success sequences: repeated planning stays stable.',
+    '',
+    '### Validation commands',
+    '',
+    '- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`',
+    ''
+  ].join('\n');
+}
+
+function setupFullRepo(specContent, slug) {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-ordered-step-'));
+  const specsDir = path.join(root, '.sdw', 'specs');
+  fs.mkdirSync(specsDir, { recursive: true });
+  fs.writeFileSync(path.join(specsDir, `${slug}.md`), specContent, 'utf8');
+  execSync('git init -q', { cwd: root, stdio: 'ignore' });
+  execSync('git config user.email "test@example.com"', { cwd: root, stdio: 'ignore' });
+  execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
+  execSync('git add .sdw', { cwd: root, stdio: 'ignore' });
+  execSync('git commit -qm "baseline"', { cwd: root, stdio: 'ignore' });
+  return root;
+}
+
+function captureLogs(fn) {
+  const logs = [];
+  const origLog = console.log;
+  const origErr = console.error;
+  console.log = (...args) => logs.push(args.join(' '));
+  console.error = (...args) => logs.push(args.join(' '));
+  try {
+    return { result: fn(), logs };
+  } finally {
+    console.log = origLog;
+    console.error = origErr;
+  }
+}
+
+// AC3 consumer: the Step 3 state output is what judge and review read. The
+// coverage record from generateDagPlan must be carried there unchanged.
+test('AC3: the Step 3 state output carries one coverage entry per ordered step', () => {
+  const slug = '00999-ordered-state';
+  const specPath = `.sdw/specs/${slug}.md`;
+  const content = fullRunSpec(slug, [
+    '- AC1: The system shall add `fetchWidget` in `src/widget.cjs`.',
+    '- AC2: The system shall keep the widget counter stable.'
+  ], [
+    '1. **Wire the helper.** Extend `src/widget.cjs` with `fetchWidget`.',
+    '   Done when: the helper is callable.',
+    '2. **Document the helper.** Update `FEATURES.md` with the widget reference page.',
+    '   Done when: the feature list names the helper.'
+  ]);
+  const root = setupFullRepo(content, slug);
+  try {
+    const { result } = captureLogs(() => sdwRun.cmdRun({
+      root,
+      specPath,
+      skipReview: true,
+      skipPr: true,
+      segregateTests: false
+    }));
+    assert.equal(result, 4, 'a covered plan pauses at dispatch');
+    const state = stateManager.findLatestRunState(root);
+    assert.equal(state.steps[3].status, 'completed');
+    const coverage = coverageWithSteps(state.steps[3].output, 2);
+    assert.deepEqual(coverage.map(stepNumberOf), [1, 2]);
+    for (const entry of coverage) {
+      assert.equal(dispositionOf(entry).kind, 'task', 'each ordered step maps to a covering task');
+    }
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+// AC3 refusal surface: refuseDagPlan prints an unmapped-ordered-step notice that
+// names the step number and deliverable and leaves no Step 4 dispatch.
+test('AC3: an unmapped-ordered-step refusal prints the notice and dispatches no task', () => {
+  const slug = '00999-ordered-refused';
+  const specPath = `.sdw/specs/${slug}.md`;
+  const content = fullRunSpec(slug, [
+    '- AC1: The system shall add `fetchWidget` in `src/widget.cjs`.',
+    '- AC2: The system shall keep the widget counter stable.'
+  ], [
+    '1. **Regenerate the site island.** Run `node scripts/build-site.cjs` to refresh the',
+    '   skills-data island for the operator; no other file is changed.',
+    '   Done when: the island reflects the helper.'
+  ]);
+  const root = setupFullRepo(content, slug);
+  try {
+    const { result, logs } = captureLogs(() => sdwRun.cmdRun({
+      root,
+      specPath,
+      skipReview: true,
+      skipPr: true,
+      segregateTests: false
+    }));
+    assert.equal(result, 1, 'the run fails at Step 3');
+    const output = logs.join('\n');
+    const refusalLine = output.split('\n').find((line) => /DAG plan refused \(unmapped-ordered-step\)/.test(line));
+    assert.ok(refusalLine, 'console names the unmapped-ordered-step refusal reason');
+    assert.match(refusalLine, /\b1\b/, 'the refusal notice names the step number');
+    assert.match(refusalLine, /skills-data island/, 'the refusal notice names the deliverable');
+    const state = stateManager.findLatestRunState(root);
+    assert.equal(state.steps[3].status, 'failed');
+    assert.deepEqual(state.dagTasks || [], [], 'no Step 4 task is dispatched');
+    const coverage = coverageWithSteps(state.steps[3].output, 1);
+    assert.match(dispositionOf(coverage[0]).reason, /unmapped-ordered-step/);
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+// ---------------------------------------------------------------------------
+// 00176 AC8: pin the spec 00175 shape from the named producer file: six
+// acceptance criteria whose ordered documentation steps (step 5) yield
+// covering DAG tasks rather than being silently dropped until judge or review.
+// ---------------------------------------------------------------------------
+
+test('00176 AC8: the six-criterion spec 00175 shape maps every ordered documentation step to a covering task', () => {
+  const content = fs.readFileSync(SPEC_00175, 'utf8');
+  assert.equal(dagPlanner.parseAcceptanceCriteria(content).length, 6, 'the pinned producer has six criteria');
+
+  const plan = planFor(content, {
+    slug: '00175-us-265-feat-sdw-ship-pr-include-a-spec',
+    blueprint: { targetFiles: ['skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs'] }
+  });
+
+  assert.notEqual(plan.refused, true, 'the six-criterion spec plans without refusal');
+  const coverage = coverageWithSteps(plan, 5);
+  assert.deepEqual(coverage.map(stepNumberOf), [1, 2, 3, 4, 5], 'coverage names all five ordered steps');
+  for (const entry of coverage) {
+    const disposition = dispositionOf(entry);
+    assert.equal(disposition.kind, 'task', `ordered step ${stepNumberOf(entry)} maps to a covering task`);
+    assert.ok(plan.tasks.find((task) => task.id === disposition.id), 'the covering task is present in the plan');
+  }
+
+  const step5Task = plan.tasks.find((task) => task.id === dispositionOf(coverage[4]).id);
+  for (const file of [
+    'skills/sdw-ship-pr/references/ship_protocol.md',
+    'FEATURES.md',
+    'docs/index.html'
+  ]) {
+    assert.ok(step5Task.targetFiles.includes(file), `the ordered documentation step owns ${file}`);
+  }
+});
diff --git a/tests/sdw_run_turbo.test.cjs b/tests/sdw_run_turbo.test.cjs
index e7b6a70..8452daf 100644
--- a/tests/sdw_run_turbo.test.cjs
+++ b/tests/sdw_run_turbo.test.cjs
@@ -875,3 +875,367 @@ test('00171 CR-001: legacy fallback snapshot limits 15/6 outrank a lowered live
     fs.rmSync(root, { recursive: true, force: true });
   }
 });
+
+// ---------------------------------------------------------------------------
+// 00176 AC4: the Step 3 turbo guardrail consumes the same declared target-file
+// set as the batch auto decision. Command arguments, regeneration scripts, and
+// the specification file itself never inflate it; declared new files count
+// before they exist.
+// ---------------------------------------------------------------------------
+
+const DECLARED_TURBO_FILES = [
+  'skills/widget/scripts/widget.cjs',
+  'tests/widget.test.cjs',
+  'docs/index.html',
+  'scripts/build-site.cjs',
+  'skills/sdw-rules/scripts/sdw_rules.cjs',
+  'tests/sdw_site.test.cjs',
+  'tests/sdw_site_interactions.test.cjs',
+  'skills/sdw-spec/scripts/validate_spec.cjs'
+];
+
+function writeDeclaredTurboFiles(root) {
+  for (const file of DECLARED_TURBO_FILES) {
+    const absolute = path.join(root, file);
+    fs.mkdirSync(path.dirname(absolute), { recursive: true });
+    fs.writeFileSync(absolute, `// fixture ${file}\n`, 'utf8');
+  }
+}
+
+function declaredTargetSpec(options = {}) {
+  const acs = options.acs || [
+    '- AC1: The system shall add `fetchWidget` in `skills/widget/scripts/widget.cjs`.',
+    '- AC2: The system shall add exact-text tests in `tests/widget.test.cjs`.',
+    '- AC3: The system shall keep the explicit-body path unchanged.',
+    '- AC4: The system shall preserve the turbo disclosure.',
+    '- AC5: The system shall bound the delivery summary.',
+    '- AC6: The system shall preserve a caller-supplied body.'
+  ];
+  const steps = options.steps === undefined ? [
+    '5. **Document the contract.** Update `docs/index.html` to describe the widget contract,',
+    '   regenerate the skills-data island with `node scripts/build-site.cjs`, and run the site tests.',
+    '   Done when: `node scripts/build-site.cjs` succeeds and',
+    '   `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs` passes.'
+  ] : options.steps;
+  const exactLine = options.exactLine === undefined
+    ? 'Exact files and symbols: `skills/widget/scripts/widget.cjs`, `tests/widget.test.cjs`.'
+    : options.exactLine;
+  const newFile = options.newFile === undefined
+    ? '- `skills/widget/references/widget.md`'
+    : options.newFile;
+  return [
+    '---',
+    'slug: turbo-demo',
+    '---',
+    '# turbo-demo',
+    '',
+    'Declared target count fixture.',
+    '',
+    '## Implementation Plan',
+    '',
+    '### Ordered steps',
+    '',
+    ...steps,
+    '',
+    '### Acceptance Criteria',
+    ...acs,
+    '',
+    exactLine,
+    '',
+    '## New files',
+    '',
+    newFile,
+    '',
+    '### Validation commands',
+    '',
+    '- `node scripts/build-site.cjs`',
+    '- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`',
+    '- `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs`',
+    '- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/turbo-demo.md`',
+    ''
+  ].join('\n');
+}
+
+function runDeclaredTurbo(root) {
+  return captureLogs(() => sdwRun.cmdRun({
+    root,
+    specPath: '.sdw/specs/turbo-demo.md',
+    turbo: true,
+    segregateTests: false
+  }));
+}
+
+test('00176 AC4: Step 3 counts four declared targets and keeps the spec-00175 shape turbo-eligible', () => {
+  const root = setupRepo(declaredTargetSpec());
+  try {
+    writeDeclaredTurboFiles(root);
+    const { result } = runDeclaredTurbo(root);
+    assert.equal(result, 4, 'a declared target count within 6 dispatches instead of refusing');
+    const state = stateManager.findLatestRunState(root);
+    const output = state.steps[3].output;
+    assert.equal(output.guardrail, 'pass');
+    assert.equal(output.targetFileCount, 4, 'validation commands, scripts and the spec path are excluded');
+    assert.deepEqual(
+      [...(output.targetFiles || [])].sort(),
+      [
+        'docs/index.html',
+        'skills/widget/references/widget.md',
+        'skills/widget/scripts/widget.cjs',
+        'tests/widget.test.cjs'
+      ],
+      'the exact declared target set is recorded at Step 3'
+    );
+    assert.equal(state.dagTasks[0].targetFiles.length, 4, 'the synthetic task fences only declared files');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00176 AC4 negative: with no declarations Step 3 counts exactly zero target files', () => {
+  const root = setupRepo(declaredTargetSpec({
+    acs: [
+      '- AC1: The system shall preserve the first behaviour.',
+      '- AC2: The system shall preserve the second behaviour.',
+      '- AC3: The system shall preserve the third behaviour.'
+    ],
+    steps: [],
+    exactLine: '',
+    newFile: ''
+  }));
+  try {
+    writeDeclaredTurboFiles(root);
+    const { result } = runDeclaredTurbo(root);
+    assert.equal(result, 4);
+    const output = stateManager.findLatestRunState(root).steps[3].output;
+    assert.equal(output.targetFileCount, 0, 'backticked validation paths are not declared targets');
+    assert.deepEqual(output.targetFiles, [], 'the exact fallback is an empty target set');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00176 AC4: Step 3 counts a declared new file before it exists', () => {
+  const root = setupRepo(declaredTargetSpec({
+    acs: [
+      '- AC1: The system shall preserve the first behaviour.',
+      '- AC2: The system shall preserve the second behaviour.'
+    ],
+    steps: [],
+    exactLine: ''
+  }));
+  try {
+    writeDeclaredTurboFiles(root);
+    assert.equal(
+      fs.existsSync(path.join(root, 'skills/widget/references/widget.md')),
+      false,
+      'the declared new file is absent on disk'
+    );
+    const { result } = runDeclaredTurbo(root);
+    assert.equal(result, 4, 'the declared count of one stays under the default guardrail');
+    const output = stateManager.findLatestRunState(root).steps[3].output;
+    assert.equal(output.targetFileCount, 1, 'the new file is counted without an existence check');
+    assert.deepEqual(output.targetFiles, ['skills/widget/references/widget.md']);
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+// ---------------------------------------------------------------------------
+// 00176 AC5 (Task 3): the Step 3 turbo guardrail excludes validation-command
+// arguments, regeneration script paths, and the specification file itself when
+// they appear inside acceptance criteria but are not declared targets. TDD-red
+// for the task-3-impl-owned extraction behavior.
+// ---------------------------------------------------------------------------
+
+test('00176 AC5: Step 3 excludes command/script/spec paths named in ACs, counting exactly zero', () => {
+  const root = setupRepo(declaredTargetSpec({
+    acs: [
+      '- AC1: The system shall validate with `node --test tests/sdw_site.test.cjs` and keep behaviour.',
+      '- AC2: The system shall regenerate with `node scripts/build-site.cjs`.',
+      '- AC3: The system shall preserve the source at `.sdw/specs/turbo-demo.md`.'
+    ],
+    steps: [],
+    exactLine: '',
+    newFile: ''
+  }));
+  try {
+    writeDeclaredTurboFiles(root);
+    const { result } = runDeclaredTurbo(root);
+    assert.equal(result, 4, 'an empty declared count stays turbo-eligible and dispatches');
+    const output = stateManager.findLatestRunState(root).steps[3].output;
+    assert.equal(output.guardrail, 'pass');
+    assert.equal(output.targetFileCount, 0, 'no command argument, script, or spec path is declared');
+    assert.deepEqual(output.targetFiles, [], 'the exact fallback is an empty target set');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+// ---------------------------------------------------------------------------
+// 00176 AC6: batch preflight and the sdw-run Step 3 guardrail resolve the same
+// declared target-file count, so an item judged turbo-eligible by the batch
+// does not fall back to full when the delegated run reaches Step 3.
+// ---------------------------------------------------------------------------
+
+function writeBatchAgreementRepo(root) {
+  const specsDir = path.join(root, '.sdw', 'specs');
+  fs.mkdirSync(specsDir, { recursive: true });
+  const files = [
+    'src/app.cjs',
+    'tests/widget.test.cjs',
+    'tests/sdw_site.test.cjs',
+    'tests/sdw_site_interactions.test.cjs',
+    'scripts/build-site.cjs',
+    'skills/sdw-rules/scripts/sdw_rules.cjs',
+    'skills/sdw-spec/scripts/validate_spec.cjs'
+  ];
+  for (const file of files) {
+    const absolute = path.join(root, file);
+    fs.mkdirSync(path.dirname(absolute), { recursive: true });
+    fs.writeFileSync(absolute, `// fixture ${file}\n`, 'utf8');
+  }
+  const spec = path.join(specsDir, '00176-batch-agree.md');
+  fs.writeFileSync(spec, [
+    '---',
+    'slug: 00176-batch-agree',
+    '---',
+    '# 00176-batch-agree',
+    '',
+    'Declared count fixture for batch/Step 3 agreement.',
+    '',
+    '## Implementation Plan',
+    '',
+    '### Acceptance Criteria',
+    '- AC1: The system shall add the widget in `src/app.cjs`.',
+    '- AC2: The system shall add exact-text tests in `tests/widget.test.cjs`.',
+    '- AC3: The system shall preserve the disclosure.',
+    '',
+    '### Validation commands',
+    '',
+    '- `node scripts/build-site.cjs`',
+    '- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`',
+    '- `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs`',
+    '- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00176-batch-agree.md`',
+    ''
+  ].join('\n'), 'utf8');
+  fs.mkdirSync(path.join(root, '.sdw'), { recursive: true });
+  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({ turboBatch: 'auto' }, null, 2), 'utf8');
+  execSync('git init -q', { cwd: root, stdio: 'ignore' });
+  execSync('git config user.email "test@example.com"', { cwd: root, stdio: 'ignore' });
+  execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
+  execSync('git add -A', { cwd: root, stdio: 'ignore' });
+  execSync('git commit -qm "baseline"', { cwd: root, stdio: 'ignore' });
+  return spec;
+}
+
+test('00176 AC6: batch auto and Step 3 share the declared count and the item does not fall back to full', () => {
+  const queue = require('../skills/sdw-batch/scripts/batch_queue.cjs');
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-ac6-agree-'));
+  try {
+    const spec = writeBatchAgreementRepo(root);
+    const contentBefore = fs.readFileSync(spec, 'utf8');
+    const code = queue.runBatch([spec], { root, noSync: true });
+    assert.equal(code, 4, 'the delegated auto item pauses at dispatch on the turbo short path');
+
+    const manifest = queue.loadManifest(queue.loadConfig(root));
+    const item = manifest.queue[0];
+    assert.equal(item.modeDecision.mode, 'turbo', 'batch preflight judges the item turbo-eligible');
+    assert.equal(item.modeDecision.basis, 'config-auto');
+    assert.equal(item.modeDecision.acCount, 3);
+    assert.equal(item.modeDecision.targetFileCount, 2, 'only the two AC-declared files count at preflight');
+
+    const state = stateManager.findLatestRunState(root);
+    assert.equal(state.mode, 'turbo', 'the delegated run stays in turbo mode');
+    assert.equal(state.steps[3].status, 'skipped');
+    const output = state.steps[3].output;
+    assert.equal(output.guardrail, 'pass');
+    assert.equal(output.targetFileCount, 2, 'validation-command and script paths do not inflate Step 3');
+    assert.deepEqual(
+      [...(output.targetFiles || [])].sort(),
+      ['src/app.cjs', 'tests/widget.test.cjs'],
+      'the same declared target set is recorded at Step 3'
+    );
+    assert.equal(
+      output.targetFileCount,
+      item.modeDecision.targetFileCount,
+      'the batch count and the Step 3 guardrail count are identical for the same specification'
+    );
+    assert.ok(!state.turboFallback, 'a turbo-eligible item does not fall back to full at Step 3');
+    assert.equal(fs.readFileSync(spec, 'utf8'), contentBefore, 'the read-only specification is unchanged by both decisions');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00176 AC6: the batch count and Step 3 count both equal the shared declared resolver count', () => {
+  const queue = require('../skills/sdw-batch/scripts/batch_queue.cjs');
+  const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-ac6-resolver-'));
+  try {
+    const spec = writeBatchAgreementRepo(root);
+    const content = fs.readFileSync(spec, 'utf8');
+    const declared = dagPlanner.resolveDeclaredTargetFiles(content, {
+      targetRoot: root,
+      slug: '00176-batch-agree'
+    });
+    assert.equal(declared.length, 2, 'the shared resolver returns exactly the declared files');
+    assert.equal(queue.countNamedExistingTargetFiles(content, root), declared.length, 'batch delegates to the shared resolver');
+    const decision = queue.resolveBatchTurboDecision({
+      config: { root },
+      manifest: { policy: { turboBatch: 'auto', turboBatchPresent: true } },
+      item: { spec: path.relative(root, spec) }
+    });
+    assert.equal(decision.targetFileCount, declared.length, 'the batch decision reports the shared count');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+// ---------------------------------------------------------------------------
+// 00176 AC7: the sdw-run Step 3 turbo guardrail consumes the same declared
+// target-file count as the batch auto decision. When declared targets exceed
+// the default 6, a batch-auto item falls back to the full path instead of
+// running the turbo short path.
+// ---------------------------------------------------------------------------
+
+test('00176 AC7: Step 3 batch-auto falls back to full when declared targets exceed the default 6', () => {
+  const files = Array.from({ length: 7 }, (_, i) => `src/subsystem-${i + 1}.cjs`);
+  const exactLine = 'Exact files and symbols: ' + files.map((file) => `\`${file}\``).join(', ') + '.';
+  const content = declaredTargetSpec({
+    acs: Array.from({ length: 4 }, (_, i) => `- AC${i + 1}: The system shall handle subsystem case ${i + 1}.`),
+    steps: [],
+    exactLine,
+    newFile: ''
+  });
+  const root = setupRepo(content);
+  try {
+    for (const file of files) {
+      const absolute = path.join(root, file);
+      fs.mkdirSync(path.dirname(absolute), { recursive: true });
+      fs.writeFileSync(absolute, `// fixture ${file}\n`, 'utf8');
+    }
+    const { result, logs } = captureLogs(() => sdwRun.cmdRun({
+      root,
+      specPath: '.sdw/specs/turbo-demo.md',
+      turbo: true,
+      turboAuto: true,
+      segregateTests: false
+    }));
+    assert.equal(result, 4, 'an over-limit auto item proceeds on the full path to dispatch');
+    assert.match(logs.join('\n'), /falling back to the full path/);
+    const state = stateManager.findLatestRunState(root);
+    assert.equal(state.mode, 'full', 'the recorded mode is full after the auto fallback');
+    assert.ok(state.turboFallback, 'a fallback record explains the full-path decision');
+    assert.equal(state.turboFallback.basis, 'auto-fallback');
+    assert.equal(state.turboFallback.acCount, 4);
+    assert.equal(state.turboFallback.targetFileCount, 7, 'all seven declared targets count at Step 3');
+    assert.equal(state.turboFallback.targetFileLimit, 6, 'the default target-file limit caused the fallback');
+    assert.equal(
+      (state.dagTasks || []).some((task) => task.id === 'task-turbo'),
+      false,
+      'no synthetic turbo task is dispatched after the fallback'
+    );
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
