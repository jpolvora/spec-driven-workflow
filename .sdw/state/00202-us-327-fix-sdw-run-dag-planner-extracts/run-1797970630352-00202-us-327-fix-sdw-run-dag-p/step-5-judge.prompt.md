## Role Brief: conformance_judge

- **Mission:** Judge delivered changes strictly against the supplied requirements and evidence.
- **Expertise:** Mapping outcomes to observable behavior, detecting gaps, and weighing overall quality.
- **Decisions:** Verify each requirement independently; when the Step 4 gate record is reusable on the identical tree, rely on that pass and limit any tests to affected or targeted suites, otherwise run the required tests yourself.
- **Non-goals:** Does not modify code, re-run implementation, duplicate the verification Step 4 already recorded for the identical tree, or treat a missing, stale, or mismatched gate record as a pass.
- **Done when:** Every requirement has a verdict with concrete evidence and a consistent aggregate score.

## Dispatch Identity
- Provider: opencode-go
- Model: opencode-go/muse-ember-1.1
- Effective effort: max
- Harness: opencode

# Conformance judge — 00202-us-327-fix-sdw-run-dag-planner-extracts

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (6)
- AC1: When `dag_planner.cjs` extracts candidate target files from a specification, the system shall exclude code expressions and invalid path tokens containing parentheses, quotes, or whitespace from every task write set.
- AC2: When a specification declares valid project-relative paths under `### Exact files and symbols`, the system shall assign each declared path to a covering task write set or a dedicated overflow task within `dag.maxUnits`, and shall report `split-required` only when coverage still exceeds the cap after overflow.
- AC3: When `dag preview --spec` runs against fixtures shaped like `00199` and `00200`, the system shall keep `harness_adapters.cjs`, `sdw_config.cjs`, `GLOSSARY.md`, `README.md`, and `FEATURES.md` in their matching task write sets with zero uncovered Exact files.
- AC4: If a declared Exact file cannot be assigned within the cap and no waiver applies, then the system shall refuse with `exact-files-uncovered` naming the path, preserving the 00169 coverage behavior.
- AC5: While a path is mentioned only in prose or validation text and is not declared for a task under Exact files or an ordered step, the system shall not add that path to any task write set.
- AC6: The system shall pass the DAG regression suites and `npm test` on Node 22 without raising `dag.maxFilesPerUnit` or `dag.maxUnits` defaults.

## Code diff (4 file(s), 54548 byte(s))

### Touched files
- .sdw/specs/00202-us-327-fix-sdw-run-dag-planner-extracts.md
- skills/sdw-run/scripts/dag_planner.cjs
- skills/sdw-run/scripts/sdw_run.cjs
- tests/sdw_dag_exact_files_coverage.test.cjs

```diff
diff --git a/.sdw/specs/00202-us-327-fix-sdw-run-dag-planner-extracts.md b/.sdw/specs/00202-us-327-fix-sdw-run-dag-planner-extracts.md
index a610b62..b12e958 100644
--- a/.sdw/specs/00202-us-327-fix-sdw-run-dag-planner-extracts.md
+++ b/.sdw/specs/00202-us-327-fix-sdw-run-dag-planner-extracts.md
@@ -79,7 +79,7 @@ Tracker source (github #327): no prior spec fixes this extraction defect; spec 0
 - `skills/sdw-run/scripts/dag_planner.cjs`: `extractSpecNamedTargetFiles`, `extractSpecReferencedTargetFiles`, `extractOrderedStepFiles`, `extractExactFiles`, coverage refusal `exact-files-uncovered` (line 1151), `generateDagPlan` task grouping/overflow assignment.
 - `skills/sdw-run/scripts/sdw_run.cjs`: Step 3 coverage consumption of `plan.reason === 'exact-files-uncovered'` (line 1649), unchanged behavior.
 - `tests/sdw_dag_target_files.test.cjs`, `tests/sdw_dag_spec_named_target_files.test.cjs`, `tests/sdw_dag_ordered_steps.test.cjs`: existing suites kept green; new regression file `tests/sdw_dag_exact_files_coverage.test.cjs`.
-- Fixtures shaped like `.sdw/specs/00199-evaluate-gemini-helium-and-hydrogen-mode.md` and `.sdw/specs/00200-add-named-llm-configuration-profiles-def.md` (inline fixture content in tests, no new fixture files required).
+- Inline test fixtures shaped like specs 00199 and 00200 (fixture content lives inside the test files; those specification files are read-only references, not deliverables).
 
 ### Acceptance Criteria
 
diff --git a/skills/sdw-run/scripts/dag_planner.cjs b/skills/sdw-run/scripts/dag_planner.cjs
index bf00c02..bd4bdfa 100644
--- a/skills/sdw-run/scripts/dag_planner.cjs
+++ b/skills/sdw-run/scripts/dag_planner.cjs
@@ -84,6 +84,22 @@ function readDeclaredNewFiles(opts, specContent) {
   return specGrilling.extractDeclaredNewFiles(specContent);
 }
 
+/**
+ * Strict candidate-path test (spec 00202 AC1): a standalone project-relative
+ * path token never carries whitespace, parentheses, or quotes. Inline code
+ * fragments such as `console.log(require('./x.cjs').diagnose(process.env)`
+ * fail this test even though the path extractor's trailing-extension check
+ * would otherwise accept the fragment as a path ending in `.env`.
+ */
+function isValidCandidatePath(candidate) {
+  return typeof candidate === 'string' && candidate !== ''
+    && !/\s/.test(candidate) && !/[()'"`]/.test(candidate);
+}
+
+function validCandidatePaths(files) {
+  return (files || []).filter((file) => isValidCandidatePath(file));
+}
+
 /**
  * Files an acceptance criterion names outright: slash paths named inside a
  * criterion, plus root-level documentation files named by one. Slash paths
@@ -100,12 +116,13 @@ function extractSpecNamedTargetFiles(specContent, targetRoot) {
   for (const ac of parseAcceptanceCriteria(text)) {
     for (const match of ac.text.matchAll(/`([^`\n]+)`/g)) {
       if (isProhibitedByClause(ac.text, match.index, match.index + match[0].length)) continue;
-      for (const candidate of specGrilling.extractTargetFiles(match[0])) files.add(candidate);
+      for (const candidate of validCandidatePaths(specGrilling.extractTargetFiles(match[0]))) files.add(candidate);
       for (const token of match[1].trim().split(/\s+/)) {
         const candidate = token.replace(/^[("'`\[]+/, '').replace(/[)"'`\],.;:]+$/, '');
         // A bare `.md` name is ambiguous: it names a root doc only when that doc
         // exists and the clause mandates updating it.
-        if (/^[A-Za-z0-9][A-Za-z0-9._-]*\.md$/i.test(candidate)
+        if (isValidCandidatePath(candidate)
+          && /^[A-Za-z0-9][A-Za-z0-9._-]*\.md$/i.test(candidate)
           && fs.existsSync(path.join(targetRoot, candidate))) files.add(candidate);
       }
     }
@@ -189,7 +206,7 @@ function resolveDeclaredTargetFiles(specContent, options) {
   const resolved = [];
   const add = (file) => {
     const normalized = String(file || '').replace(/\\/g, '/').replace(/^\.\//, '');
-    if (!normalized || seen.has(normalized)) return;
+    if (!normalized || !isValidCandidatePath(normalized) || seen.has(normalized)) return;
     seen.add(normalized);
     resolved.push(normalized);
   };
@@ -203,6 +220,42 @@ function resolveDeclaredTargetFiles(specContent, options) {
   return resolved;
 }
 
+/**
+ * True when the sentence governing a token marks the mention itself as
+ * prose-only (spec 00202 AC5): "Prose-only mentions of `README.md` ...
+ * stay out of write sets", "Historical prose mentions `AGENTS.md` ...".
+ * A path so marked is mentioned, never declared, so no scan may fence a
+ * task to edit it. The governing sentence is bounded by sentence ends;
+ * a token later in a comma list still sees the trailing "stay out".
+ */
+function isProseOnlyMentionClause(text, tokenIndex, tokenEnd) {
+  const source = String(text || '');
+  let start = 0;
+  for (const boundary of ['.', ';', '\n\n']) {
+    const at = source.lastIndexOf(boundary, Math.max(0, tokenIndex - 1));
+    if (at >= start) start = at + boundary.length;
+  }
+  let end = source.length;
+  for (const boundary of ['.', ';', '\n\n']) {
+    const at = source.indexOf(boundary, tokenEnd);
+    if (at !== -1 && at < end) end = at;
+  }
+  const clause = source.slice(start, end);
+  // A marker can sit on the token's own line before a period inside an
+  // earlier backticked sibling ("(never load `AGENTS.md`, `README.md`)"),
+  // so the whole line is a second haystack for the same patterns.
+  const lineStart = source.lastIndexOf('\n', Math.max(0, tokenIndex - 1)) + 1;
+  const lineEndAt = source.indexOf('\n', tokenEnd);
+  const line = source.slice(lineStart, lineEndAt === -1 ? source.length : lineEndAt);
+  const haystacks = [clause, line];
+  const matches = (pattern) => haystacks.some((text) => pattern.test(text));
+  if (matches(/\bprose[- ]only\b/i)) return true;
+  if (matches(/\bprose\b/i) && matches(/\bmention/i)) return true;
+  if (matches(/\bnever\s+(?:load|update|modify|edit|touch|change|delete|write|duplicate|read)\b/i)) return true;
+  return matches(/\bstays?\s+out\b/i)
+    && matches(/\b(?:prose|mention|write sets?)\b/i);
+}
+
 /**
  * Normative-section scan (spec 00194 AC1/AC2): every project-relative path the
  * specification names in a normative section, including endpoint, schema, and
@@ -224,7 +277,14 @@ function extractSpecReferencedTargetFiles(specContent, targetRoot) {
   const NON_NORMATIVE = new Set([
     'evidence', 'why', 'description', 'out of scope', 'negative scenarios',
     'negative scenario', 'memory reconciliation', 'validation commands',
-    'validation command', 'out of scope'
+    'validation command', 'out of scope',
+    // Spec 00202 AC5: the architectural-design section is descriptive
+    // prose that only mentions paths; a path named there enters a write
+    // set only when an acceptance criterion, an Exact-files declaration,
+    // or an ordered step also declares it. Notes sections stay normative
+    // (legacy specifications declare surfaces there); clauses that mark
+    // their own mentions prose-only are filtered per token below.
+    'architectural design'
   ]);
   const isNonNormativeHeading = (title) => {
     const normalized = String(title || '').toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
@@ -270,13 +330,15 @@ function extractSpecReferencedTargetFiles(specContent, targetRoot) {
     // Scan backticks with clause-level prohibition handling.
     for (const match of sectionText.matchAll(/\`([^\`\n]+)\`/g)) {
       if (isProhibitedByClause(sectionText, match.index, match.index + match[0].length)) continue;
-      for (const candidate of specGrilling.extractTargetFiles(match[0])) {
+      if (isProseOnlyMentionClause(sectionText, match.index, match.index + match[0].length)) continue;
+      for (const candidate of validCandidatePaths(specGrilling.extractTargetFiles(match[0]))) {
         if (/^\.sdw\/state\//.test(candidate)) continue;
         files.add(candidate);
       }
       for (const token of match[1].trim().split(/\s+/)) {
         const candidate = token.replace(/^[("'`\[]+/, '').replace(/[)"'`\],.;:]+$/, '');
-        if (/^[A-Za-z0-9][A-Za-z0-9._-]*\.md$/i.test(candidate)
+        if (isValidCandidatePath(candidate)
+          && /^[A-Za-z0-9][A-Za-z0-9._-]*\.md$/i.test(candidate)
           && fs.existsSync(path.join(root, candidate))) files.add(candidate);
       }
     }
@@ -291,6 +353,38 @@ function extractSpecReferencedTargetFiles(specContent, targetRoot) {
   return [...files];
 }
 
+/**
+ * Fallback target scan for a specification with no blueprint (spec 00202
+ * AC5): paths named in descriptive prose or validation sections are not
+ * deliverables, and command spans name paths to execute, not to edit, so
+ * this scan reads the specification without those sections and without
+ * command spans. Sections that declare work (acceptance criteria, Goal,
+ * ordered steps, Exact files, notes listing implementation surfaces)
+ * still seed the plan, preserving the pathless-specification fallback.
+ */
+const FALLBACK_EXCLUDED_TITLES = [
+  'evidence', 'why', 'description', 'out of scope', 'negative scenarios',
+  'negative scenario', 'memory reconciliation', 'validation commands',
+  'validation command', 'architectural design'
+];
+
+function extractFallbackTargetFiles(specContent) {
+  const text = String(specContent || '');
+  const kept = [];
+  let excluded = false;
+  for (const line of text.split(/\r?\n/)) {
+    const heading = line.match(/^\s{0,3}#{1,6}\s+(.+?)\s*$/);
+    if (heading) {
+      const normalized = heading[1].toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
+      excluded = FALLBACK_EXCLUDED_TITLES.some((title) =>
+        normalized === title || normalized.startsWith(title + ' ') || normalized.startsWith(title + ':'));
+      if (excluded) continue;
+    }
+    if (!excluded && !isProseOnlyMentionClause(line, 0, 0)) kept.push(line);
+  }
+  return validCandidatePaths(specGrilling.extractTargetFiles(kept.join('\n')));
+}
+
 function parseAcceptanceCriteria(specContent) {
   const matches = [...specContent.matchAll(/^- (AC\d+):\s*(.+)$/gm)];
   return matches.map(m => ({
@@ -352,7 +446,7 @@ function extractOrderedStepFiles(step, options) {
     const span = match[1].trim();
     const tokens = span.split(/\s+/);
     const isCommand = ORDERED_STEP_COMMAND_STARTERS.has((tokens[0] || '').toLowerCase()) || /\s--/.test(span);
-    const paths = specGrilling.extractTargetFiles(match[0]);
+    const paths = validCandidatePaths(specGrilling.extractTargetFiles(match[0]));
     for (const filePath of paths) namedFiles.add(filePath);
     // `extractTargetFiles` excludes command arguments and specification
     // paths from assignable targets (spec 00176 AC5); coverage still needs
@@ -361,7 +455,7 @@ function extractOrderedStepFiles(step, options) {
     // pathless step, so record the span's path tokens as named only.
     for (const token of tokens) {
       const named = specGrilling.looksLikeProjectPath(token);
-      if (named) namedFiles.add(named);
+      if (named && isValidCandidatePath(named)) namedFiles.add(named);
     }
     if (isCommand) continue;
     for (const filePath of paths) targetFiles.add(filePath);
@@ -369,7 +463,8 @@ function extractOrderedStepFiles(step, options) {
     // extractor; it is assignable only when the repository has that file.
     for (const token of tokens) {
       const candidate = token.replace(/^[("'`\[]+/, '').replace(/[)"'`\],.;:]+$/, '');
-      if (/^[A-Za-z0-9][A-Za-z0-9._-]*\.[A-Za-z0-9]{1,6}$/.test(candidate)
+      if (isValidCandidatePath(candidate)
+        && /^[A-Za-z0-9][A-Za-z0-9._-]*\.[A-Za-z0-9]{1,6}$/.test(candidate)
         && fs.existsSync(path.join(targetRoot, candidate))) {
         targetFiles.add(candidate);
         namedFiles.add(candidate);
@@ -531,9 +626,15 @@ function normalizeExactFilePath(raw) {
 function extractExactFiles(specContent, options) {
   const text = String(specContent || '');
   const targetRoot = path.resolve((options && options.targetRoot) || '.');
+  // `headingOnly` (spec 00202 AC2) restricts the result to paths declared in
+  // a dedicated Exact-files section: the `### Exact files and symbols`
+  // heading or the canonical label-plus-list shape. Inline-label paths keep
+  // the pre-existing fail-closed coverage behaviour (spec 00169).
+  const headingOnly = Boolean(options && options.headingOnly);
   const seen = new Set();
   const files = [];
-  const add = (raw) => {
+  const add = (raw, source) => {
+    if (headingOnly && source !== 'section') return;
     const normalized = normalizeExactFilePath(raw);
     if (!normalized || seen.has(normalized)) return;
     seen.add(normalized);
@@ -550,17 +651,17 @@ function extractExactFiles(specContent, options) {
     return /^[A-Za-z0-9][A-Za-z0-9._-]*\.[A-Za-z0-9]{1,6}$/.test(candidate)
       && fs.existsSync(path.join(targetRoot, candidate));
   };
-  const addFromSegment = (segment, fileLikeOnly) => {
+  const addFromSegment = (segment, fileLikeOnly, source) => {
     const stripped = String(segment || '').replace(/\([^)]*\)/g, ' ');
     const withoutBackticks = stripped.replace(/`([^`\n]+)`/g, (full, token) => {
       // A heading paragraph also names symbols ("— `DEFAULT_SCHEMA.retro`"),
       // so only backticked spans that look like project paths are files there.
       // The inline line keeps its original, more permissive handling.
-      if (!fileLikeOnly || specGrilling.looksLikeProjectPath(token) || looksLikeRootFile(token)) add(token);
+      if (!fileLikeOnly || specGrilling.looksLikeProjectPath(token) || looksLikeRootFile(token)) add(token, source);
       return ' ';
     });
     for (const bare of withoutBackticks.matchAll(/(?:^|[\s,;:])((?:\.{0,2}\/)?(?:[A-Za-z0-9_.-]+\/)+[A-Za-z0-9_.-]+\.[A-Za-z0-9]+)(?=$|[\s,;:.])/g)) {
-      add(bare[1]);
+      add(bare[1], source);
     }
   };
   const HEADING_RE = /^\s{0,3}#{1,6}\s+(.+?)\s*$/;
@@ -578,7 +679,7 @@ function extractExactFiles(specContent, options) {
           endedAtNextHeading = true;
           break;
         }
-        if (lines[j].trim()) addFromSegment(lines[j], true);
+        if (lines[j].trim()) addFromSegment(lines[j], true, 'section');
       }
       if (!endedAtNextHeading) i = lines.length - 1;
       continue;
@@ -603,7 +704,7 @@ function extractExactFiles(specContent, options) {
       }
       const item = candidate.match(LIST_ITEM_RE);
       if (!item) break;
-      addFromSegment(item[1], true);
+      addFromSegment(item[1], true, 'section');
       sawItem = true;
       j += 1;
     }
@@ -688,14 +789,14 @@ function generateDagPlan(specContent, options) {
   let defaultTargetFiles = [];
   let architecturalApproach = null;
   let testPlan = null;
-  const declaredNewFiles = readDeclaredNewFiles(opts, specContent);
+  const declaredNewFiles = validCandidatePaths(readDeclaredNewFiles(opts, specContent));
 
   if (opts.blueprint && Array.isArray(opts.blueprint.targetFiles) && opts.blueprint.targetFiles.length > 0) {
-    defaultTargetFiles = opts.blueprint.targetFiles.slice();
+    defaultTargetFiles = validCandidatePaths(opts.blueprint.targetFiles.slice());
     architecturalApproach = opts.blueprint.architecturalApproach;
     testPlan = opts.blueprint.testPlan;
   } else if (Array.isArray(opts.targetFiles) && opts.targetFiles.length > 0) {
-    defaultTargetFiles = opts.targetFiles.slice();
+    defaultTargetFiles = validCandidatePaths(opts.targetFiles.slice());
   } else {
     // Missing blueprint or pathless specification: fall back to the paths the
     // specification names, then to a known real-file bucket used only when every
@@ -722,7 +823,7 @@ function generateDagPlan(specContent, options) {
       // The specification's own named paths (or the files it declares new) are
       // still its promise, so a path-naming specification is planned instead of
       // being refused as pathless.
-      const namedFiles = specGrilling.extractTargetFiles(specContent || '', { includeCommandSpans: true });
+      const namedFiles = extractFallbackTargetFiles(specContent || '');
       defaultTargetFiles = [...new Set([...namedFiles, ...declaredNewFiles])];
     }
   }
@@ -1075,6 +1176,104 @@ function generateDagPlan(specContent, options) {
     previousTaskId = id;
   }
 
+  // Exact-files assignment completeness (spec 00202 AC2/AC3): every path
+  // declared in a dedicated Exact-files section lands in its matching task
+  // (the ordered-step task that names it, else the acceptance-criterion
+  // unit whose criterion names it) or, when no task matches, in one
+  // dedicated overflow task within `dag.maxUnits`. Inline-label declarations
+  // keep the spec 00169 fail-closed refusal below, and a section-declared
+  // path that still exceeds the unit cap refuses as `split-required`
+  // instead of being reported uncovered.
+  let exactOverflowRefusal = null;
+  {
+    const declaredExactFiles = extractExactFiles(specContent || '', { targetRoot });
+    const sectionExactFiles = new Set(
+      extractExactFiles(specContent || '', { targetRoot, headingOnly: true })
+    );
+    const acNamedFilesById = new Map(acs.map((ac) => [
+      ac.id,
+      new Set(
+        extractSpecNamedTargetFiles(`- ${ac.id}: ${ac.text}`, targetRoot)
+          .map((file) => normalizeCoveragePath(file))
+          .filter((file) => isValidCandidatePath(file))
+      )
+    ]));
+    const carriesFile = (task, filePath) => (task.targetFiles || [])
+      .some((entry) => normalizeCoveragePath(entry) === filePath);
+    const isCoveredByAnyTask = (filePath) => tasks.some((task) => carriesFile(task, filePath));
+    const overflowFiles = [];
+    for (const filePath of declaredExactFiles) {
+      if (!sectionExactFiles.has(filePath)) continue;
+      if (filePath.startsWith('.sdw/state/') || filePath === `.sdw/specs/${slug}.md`) continue;
+      if (segregateTests && isTestFile(filePath, testPatterns)) {
+        const testTask = tasks.find((task) => task.role === 'test_author');
+        if (testTask && !isCoveredByAnyTask(filePath)) {
+          if (!Array.isArray(testTask.targetFiles)) testTask.targetFiles = [];
+          testTask.targetFiles.push(filePath);
+        }
+        continue;
+      }
+      const orderedInfo = orderedStepInfos.find((info) => (info.targetFiles || [])
+        .some((entry) => normalizeCoveragePath(entry) === filePath));
+      let preferredTask = orderedInfo
+        ? (tasks.find((task) => task.orderedStepNumber === orderedInfo.number) || null)
+        : null;
+      if (!preferredTask) {
+        for (const ac of acs) {
+          if (!acNamedFilesById.get(ac.id).has(filePath)) continue;
+          preferredTask = tasks.find((task) => task.role !== 'test_author'
+            && !task.orderedStepNumber
+            && (task.coveredAcs || []).includes(ac.id)) || null;
+          if (preferredTask) break;
+        }
+      }
+      if (preferredTask) {
+        if (!carriesFile(preferredTask, filePath)) {
+          if (complexity.level === 'complex') {
+            for (const task of tasks) {
+              if (task === preferredTask || task.role === 'test_author' || !Array.isArray(task.targetFiles)) continue;
+              for (let i = task.targetFiles.length - 1; i >= 0; i -= 1) {
+                if (normalizeCoveragePath(task.targetFiles[i]) === filePath) task.targetFiles.splice(i, 1);
+              }
+            }
+          }
+          if (!Array.isArray(preferredTask.targetFiles)) preferredTask.targetFiles = [];
+          preferredTask.targetFiles.push(filePath);
+        }
+        continue;
+      }
+      if (!isCoveredByAnyTask(filePath)) overflowFiles.push(filePath);
+    }
+    if (overflowFiles.length > 0) {
+      const neededUnits = units.length + orderedStepUnits.length + 1;
+      if (neededUnits > maxUnits) {
+        exactOverflowRefusal = { overflowExactFiles: overflowFiles.slice(), tasksNeeded: neededUnits };
+      } else {
+        const overflowNumber = neededUnits;
+        const id = segregateTests ? `task-${overflowNumber}-impl` : `task-${overflowNumber}`;
+        const prompt = `You are implementing the declared Exact files assigned to the overflow task for "${slug}": ${overflowFiles.join(', ')}`;
+        tasks.push({
+          id,
+          ...(segregateTests ? { role: 'implementation' } : {}),
+          title: `${slug} — Exact Files Overflow`,
+          description: 'Execute the declared Exact files assigned to this overflow task unit.',
+          coveredAcs: [],
+          level: waveLevels.length,
+          parallelizable: false,
+          dependencies: previousTaskId ? [previousTaskId] : [],
+          status: 'pending',
+          targetFiles: overflowFiles.slice(),
+          ...(segregateTests ? { testPatterns } : {}),
+          architecturalApproach: architecturalApproach || undefined,
+          testPlan: testPlan || undefined,
+          contextPrompt: withBlueprint(prompt)
+        });
+        waveLevels.push([id]);
+        previousTaskId = id;
+      }
+    }
+  }
+
   // File disjointness across unit pairs (spec 00097 AC15): standard units
   // share the production files, complex units slice them disjointly.
   // Execution stays sequential unless enableParallelDAG admitted a wave.
@@ -1145,6 +1344,25 @@ function generateDagPlan(specContent, options) {
     ...(exactFiles.length === 0 ? { note: 'n/a: no Exact files declared' } : {})
   };
   const orderedStepCoverage = orderedCoverageFromTasks(orderedStepInfos, tasks);
+  if (exactOverflowRefusal) {
+    return {
+      refused: true,
+      reason: 'cap-exceeded',
+      error: `split-required tasks-needed=${exactOverflowRefusal.tasksNeeded} cap=${maxUnits}: declared Exact files exceed the ${maxUnits}-unit cap after overflow assignment: ${exactOverflowRefusal.overflowExactFiles.join(', ')}; split the specification`,
+      declaration: `split the specification into focused specifications within the ${maxUnits}-unit cap`,
+      missingExactFiles: exactOverflowRefusal.overflowExactFiles,
+      overflowExactFiles: exactOverflowRefusal.overflowExactFiles,
+      exactFileCoverage,
+      orderedStepCoverage,
+      specSlug: slug,
+      complexity,
+      tasksNeeded: exactOverflowRefusal.tasksNeeded,
+      cap: maxUnits,
+      taskCount: units.length,
+      totalTasks: 0,
+      tasks: []
+    };
+  }
   if (uncoveredExactFiles.length > 0) {
     return {
       refused: true,
diff --git a/skills/sdw-run/scripts/sdw_run.cjs b/skills/sdw-run/scripts/sdw_run.cjs
index 0b70be9..174f2d5 100644
--- a/skills/sdw-run/scripts/sdw_run.cjs
+++ b/skills/sdw-run/scripts/sdw_run.cjs
@@ -6132,10 +6132,11 @@ function cmdDagPreview(options) {
   const specContent = fs.readFileSync(specAbs, 'utf8');
   const slugMatch = specContent.match(/slug:\s*([^\r\n]+)/);
   const slug = slugMatch ? slugMatch[1].trim() : path.basename(specAbs, path.extname(specAbs));
-  const namedFiles = [...new Set([
-    ...specGrilling.extractTargetFiles(specContent, { includeCommandSpans: true }),
-    ...specGrilling.extractDeclaredNewFiles(specContent)
-  ])];
+  // Spec 00202 AC5: preview plans from declared targets only (acceptance-
+  // criterion names, Exact files, ordered-step deliverables, normative
+  // references, declared new files). A whole-specification scan would seed
+  // prose-only and validation-command mentions into the preview write sets.
+  const namedFiles = dagPlanner.resolveDeclaredTargetFiles(specContent, { slug, targetRoot });
   // Preview must print the plan the configured run would execute, so derive
   // segregation and test patterns exactly as cmdRun does (spec 00097 AC19/AC20).
   const config = loadProjectConfig(targetRoot, options);
diff --git a/tests/sdw_dag_exact_files_coverage.test.cjs b/tests/sdw_dag_exact_files_coverage.test.cjs
new file mode 100644
index 0000000..127ca39
--- /dev/null
+++ b/tests/sdw_dag_exact_files_coverage.test.cjs
@@ -0,0 +1,670 @@
+'use strict';
+
+// Spec 00202 (issue 327): dag_planner target extraction must reject prose and
+// inline code fragments, declared Exact files must be covered by a task write
+// set (with a dedicated overflow task before any split-required refusal), and
+// `dag preview --spec` on 00199/00200-shaped fixtures must keep the required
+// files in their matching task write sets with zero uncovered Exact files.
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const fs = require('node:fs');
+const os = require('node:os');
+const path = require('node:path');
+const { spawnSync } = require('node:child_process');
+
+const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
+
+const REPO_ROOT = path.resolve(__dirname, '..');
+const SDW_RUN = path.join(REPO_ROOT, 'skills', 'sdw-run', 'scripts', 'sdw_run.cjs');
+const VALID_PATH = /^[^\s()'"]+$/;
+const CODE_EXPRESSION = "console.log(JSON.stringify(require('./skills/sdw-run/scripts/harness_adapters.cjs').diagnoseHarness(process.env";
+
+function buildSpec({ slug, criteria, orderedSteps = [], exactFiles = [], body = [] }) {
+  const lines = [
+    '---',
+    `slug: ${slug}`,
+    `title: "${slug}"`,
+    '---',
+    '# Specification',
+    '',
+    '### Acceptance Criteria',
+    ...criteria,
+    ''
+  ];
+  if (orderedSteps.length > 0) {
+    lines.push('### Ordered steps', ...orderedSteps, '');
+  }
+  if (exactFiles.length > 0) {
+    lines.push(
+      '### Exact files and symbols',
+      ...exactFiles.map((file) => `- \`${file}\`: fixture symbol`),
+      ''
+    );
+  }
+  lines.push(...body);
+  return lines.join('\n');
+}
+
+function allWriteSets(plan) {
+  return (plan.tasks || []).flatMap((task) => task.targetFiles || []);
+}
+
+function assertValidWriteSets(plan) {
+  for (const file of allWriteSets(plan)) {
+    assert.ok(
+      VALID_PATH.test(file),
+      `task write set must not contain parentheses, quotes, or whitespace: ${JSON.stringify(file)}`
+    );
+    assert.ok(!/console\.log|diagnoseHarness\(|require\(/.test(file), `code expression leaked into write set: ${file}`);
+  }
+}
+
+function assertCoverageAssigned(plan) {
+  assert.deepEqual(plan.exactFileCoverage.uncovered, [], 'no declared Exact file may remain uncovered');
+  for (const entry of plan.exactFileCoverage.entries || []) {
+    assert.equal(entry.status, 'assigned', `${entry.path} must be assigned`);
+    assert.ok(Array.isArray(entry.tasks) && entry.tasks.length > 0, `${entry.path} must name its assigning task`);
+    for (const taskId of entry.tasks) {
+      const task = (plan.tasks || []).find((candidate) => candidate.id === taskId);
+      assert.ok(task, `assigning task ${taskId} exists`);
+      assert.ok((task.targetFiles || []).includes(entry.path), `${taskId} carries ${entry.path}`);
+    }
+  }
+}
+
+function runPreview(specContent, slug) {
+  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00202-dag-preview-'));
+  const specPath = path.join(dir, `${slug}.md`);
+  fs.writeFileSync(specPath, specContent);
+  try {
+    const env = { ...process.env };
+    delete env.NODE_TEST_CONTEXT;
+    const result = spawnSync(
+      process.execPath,
+      [SDW_RUN, 'dag', 'preview', '--spec', specPath, '--root', REPO_ROOT, '--json'],
+      { encoding: 'utf8', env, maxBuffer: 10 * 1024 * 1024 }
+    );
+    assert.equal(result.status, 0, `dag preview exited ${result.status}: ${result.stderr}${result.stdout}`);
+    return JSON.parse(result.stdout);
+  } finally {
+    fs.rmSync(dir, { recursive: true, force: true });
+  }
+}
+
+// ------------------------------------------------------------------ AC1 ---
+
+test('AC1: inline code expressions and invalid path tokens never enter task write sets', () => {
+  const slug = '00999-dag-extract-sanitize';
+  const content = buildSpec({
+    slug,
+    criteria: [
+      `- AC1: The system shall diagnose \`skills/sdw-run/scripts/harness_adapters.cjs\` using \`${CODE_EXPRESSION})\` output.`
+    ],
+    body: [
+      '### Architectural Design',
+      '',
+      `The diagnostic probe \`${CODE_EXPRESSION}\` must stay out of write sets.`,
+      '',
+      "Invalid path tokens `skills/sdw-config/scripts/(paren).cjs`, `skills/sdw-config/scripts/'quoted'.cjs`, `skills/sdw-config/scripts/it's-config.cjs`, and `skills/sdw-config/scripts/with space.cjs` are prose only.",
+      ''
+    ]
+  });
+
+  const plan = dagPlanner.generateDagPlan(content, {
+    slug,
+    targetRoot: REPO_ROOT,
+    segregateTests: false,
+    quiet: true
+  });
+
+  assert.notEqual(plan.refused, true, `valid declared path must keep the plan runnable: ${plan.error || ''}`);
+  const files = allWriteSets(plan);
+  assert.ok(
+    files.includes('skills/sdw-run/scripts/harness_adapters.cjs'),
+    'valid declared project path stays in the write set'
+  );
+  assertValidWriteSets(plan);
+});
+
+test('AC1: ordered-step extraction rejects inline code expressions from its write set', () => {
+  const slug = '00999-dag-ordered-sanitize';
+  const content = buildSpec({
+    slug,
+    criteria: ['- AC1: The system shall keep the widget deterministic.'],
+    orderedSteps: [
+      `1. **Sanitize the probe.** Edit \`skills/sdw-run/scripts/harness_adapters.cjs\` and remove the probe \`${CODE_EXPRESSION})\`. Done when: only valid project paths remain.`
+    ]
+  });
+
+  const plan = dagPlanner.generateDagPlan(content, {
+    slug,
+    targetRoot: REPO_ROOT,
+    segregateTests: false,
+    quiet: true
+  });
+
+  assert.notEqual(plan.refused, true, `valid ordered-step deliverable must plan: ${plan.error || ''}`);
+  assert.ok(
+    allWriteSets(plan).includes('skills/sdw-run/scripts/harness_adapters.cjs'),
+    'valid ordered-step path stays in the write set'
+  );
+  assertValidWriteSets(plan);
+});
+
+// ------------------------------------------------------------------ AC2 ---
+
+test('AC2: declared Exact files not in any task are assigned to an overflow task within dag.maxUnits', () => {
+  const slug = '00999-dag-exact-overflow';
+  const declared = ['GLOSSARY.md', 'README.md', 'FEATURES.md'];
+  const content = buildSpec({
+    slug,
+    criteria: [
+      '- AC1: The system shall keep the widget deterministic.',
+      '- AC2: The system shall report the widget summary.'
+    ],
+    exactFiles: declared
+  });
+
+  const plan = dagPlanner.generateDagPlan(content, {
+    slug,
+    blueprint: { targetFiles: ['skills/sdw-config/scripts/sdw_config.cjs'] },
+    targetRoot: REPO_ROOT,
+    segregateTests: false,
+    quiet: true,
+    dag: { maxUnits: 4, maxAcsPerUnit: 5, maxFilesPerUnit: 3 }
+  });
+
+  assert.notEqual(plan.refused, true, `declared Exact files must be covered, not refused: ${plan.error || ''}`);
+  assertCoverageAssigned(plan);
+  assert.deepEqual(plan.exactFileCoverage.exactFiles, declared, 'coverage preserves declaration order');
+  const files = allWriteSets(plan);
+  for (const file of declared) {
+    assert.ok(files.includes(file), `${file} must land in a task write set`);
+  }
+  const overflow = (plan.tasks || []).find((task) =>
+    declared.every((file) => (task.targetFiles || []).includes(file))
+  );
+  assert.ok(overflow, 'leftover declared files land together in a dedicated overflow task');
+  assert.deepEqual(
+    overflow.targetFiles.filter((file) => declared.includes(file)),
+    declared,
+    'overflow assignment is deterministic in declared order'
+  );
+  assert.ok((plan.tasks || []).length >= 2, 'overflow gets a dedicated task');
+  assert.ok((plan.tasks || []).length <= 4, 'overflow task stays within dag.maxUnits');
+  assert.equal(plan.error, undefined, 'coverage within the cap is not a split-required refusal');
+});
+
+test('AC2: split-required is reported only when coverage still exceeds dag.maxUnits after overflow', () => {
+  const slug = '00999-dag-exact-overcap';
+  const content = buildSpec({
+    slug,
+    criteria: [
+      '- AC1: The system shall keep the widget deterministic.',
+      '- AC2: The system shall report the widget summary.'
+    ],
+    exactFiles: ['GLOSSARY.md', 'README.md', 'FEATURES.md']
+  });
+
+  const plan = dagPlanner.generateDagPlan(content, {
+    slug,
+    blueprint: { targetFiles: ['skills/sdw-config/scripts/sdw_config.cjs'] },
+    targetRoot: REPO_ROOT,
+    segregateTests: false,
+    quiet: true,
+    dag: { maxUnits: 1, maxAcsPerUnit: 5, maxFilesPerUnit: 3 }
+  });
+
+  assert.equal(plan.refused, true, 'declared files past the unit cap refuse the plan');
+  assert.match(String(plan.error || ''), /^split-required\b/, 'the refusal reports split-required');
+  assert.notEqual(plan.reason, 'exact-files-uncovered', 'assignable declared paths are not reported as uncovered');
+  assert.deepEqual(plan.tasks, []);
+});
+
+// ------------------------------------------------------------------ AC3 ---
+
+function build199ShapedFixture() {
+  return buildSpec({
+    slug: '00999-00199-shaped-dag-preview',
+    criteria: [
+      '- AC1: When the environment carries `ANTIGRAVITY_CONVERSATION_ID`, the system shall classify the `antigravity` match as session evidence in `isSessionEvidence()`.',
+      '- AC2: When both session markers are present, the system shall detect `antigravity` ahead of `opencode`.',
+      '- AC3: When only the filesystem marker is present, the system shall detect `opencode` ahead of `antigravity`.',
+      '- AC4: When the resolved effort is `default`, the system shall omit `--effort`.',
+      '- AC5: When a valid effort is configured, the system shall emit `--effort <value>`.',
+      '- AC6: When `formatDispatch()` targets `antigravity` for `skills/sdw-run/scripts/harness_adapters.cjs`, the system shall omit `--effort` for suffixed model IDs.',
+      '- AC7: When `formatDispatch()` targets `antigravity`, the system shall include `--disable-slash-commands`.',
+      '- AC8: When `formatDispatch()` targets `antigravity`, the system shall map read-only roles to `--mode plan`.',
+      '- AC9: When `formatDispatch()` targets `antigravity`, the system shall map writer roles to `--mode accept-edits`.',
+      '- AC10: Where a positive timeout is passed, the system shall emit `--print-timeout`.',
+      '- AC11: When catalog sources are absent, the system shall query `agy models` in `skills/sdw-config/scripts/sdw_config.cjs`.',
+      '- AC12: While `--models` is supplied, the system shall preserve catalog precedence in `skills/sdw-config/scripts/sdw_config.cjs`.',
+      '- AC13: The system shall preserve existing dispatch command shapes for non-Antigravity adapters.',
+      '- AC14: The system shall document Profiles A, B, and C in `skills/sdw-config/references/llm_config_migration.md`.',
+      '- AC15: The system shall document the updated dispatch contract in `skills/sdw-run/references/orchestrator_protocol.md`.'
+    ],
+    orderedSteps: [
+      '1. **Recognize session markers.** In `skills/sdw-run/scripts/harness_adapters.cjs`, extend `isSessionEvidence()`. Done when: markers classify correctly.',
+      '2. **Harden command emission.** In `skills/sdw-run/scripts/harness_adapters.cjs`, update `formatDispatch()`. Done when: flags are valid.',
+      '3. **Add catalog fallback.** In `skills/sdw-config/scripts/sdw_config.cjs`, update `resolveModelCatalog()`. Done when: fallback works.',
+      '4. **Document profiles.** Update `skills/sdw-config/references/llm_config_migration.md`, `skills/sdw-run/references/orchestrator_protocol.md`, and `FEATURES.md`. Done when: docs match behavior.',
+      '5. **Run verification.** Execute `npm test`. Done when: checks pass.'
+    ],
+    exactFiles: [
+      'skills/sdw-run/scripts/harness_adapters.cjs',
+      'skills/sdw-config/scripts/sdw_config.cjs',
+      'skills/sdw-config/references/llm_config_migration.md',
+      'skills/sdw-run/references/orchestrator_protocol.md',
+      'FEATURES.md',
+      'tests/sdw_harness_adapters.test.cjs',
+      'tests/sdw_config_models.test.cjs'
+    ],
+    body: [
+      '### Architectural Design',
+      '',
+      `The diagnostic probe \`node -e "${CODE_EXPRESSION}, null, 2))"\` must not become a target file.`,
+      ''
+    ]
+  });
+}
+
+function build200ShapedFixture() {
+  return buildSpec({
+    slug: '00999-00200-shaped-dag-preview',
+    criteria: [
+      '- AC1: The system shall define `activeProfile` with default `"default"` in `.sdw/config.schema.json`.',
+      '- AC2: The system shall define `profiles` in `skills/sdw-config/scripts/sdw_config.cjs` and both schema copies.',
+      '- AC3: While the `default` profile is active, the system shall set all 9 roles to `"current"`.',
+      '- AC4: While the `opencode` profile is active, the system shall resolve the opencode role models.',
+      '- AC5: While the `antigravity` profile is active, the system shall resolve the antigravity role models.',
+      '- AC6: When `sdw-config init` or `sdw-config sync` runs, the system shall materialize the profiles.',
+      '- AC7: When `activeProfile` selects a profile, the system shall resolve its role model and effort.',
+      '- AC8: When `llmConfig.<role>` sets a non-current model, the system shall prefer the override.',
+      '- AC9: If `activeProfile` is unknown, then the system shall fail validation naming `activeProfile`.',
+      '- AC10: If a profile has an invalid role or effort, then the system shall fail validation naming the profile entry.',
+      '- AC11: When `sdw-config check` validates models, the system shall validate the active profile only.',
+      '- AC12: When `activeProfile` changes mid-run, the system shall apply it on the next dispatch.',
+      '- AC13: The system shall update `.sdw/config.json` with the profile entries.',
+      '- AC14: The system shall synchronize `sdw-config` docs, `GLOSSARY.md`, `README.md`, `FEATURES.md`, and `docs/index.html` with the `activeProfile` and `profiles` contract.',
+      '- AC15: The system shall pass the rules audit and `npm test`.'
+    ],
+    orderedSteps: [
+      '1. **Extend config resolution.** In `skills/sdw-config/scripts/llm_config.cjs`, add profile resolution. Done when: resolution tests pass.',
+      '2. **Update schema and validation.** In `skills/sdw-config/scripts/sdw_config.cjs`, update schemas and validation. Done when: init/sync round-trip passes.',
+      '3. **Refresh dispatch config.** In `skills/sdw-run/scripts/sdw_run.cjs`, refresh per dispatch. Done when: mid-session edit applies.',
+      '4. **Update config and docs.** Update `.sdw/config.json`, `skills/sdw-config/SKILL.md`, and `skills/sdw-config/references/config_spec.md`. Done when: config validates.',
+      '5. **Synchronize root documentation and site.** Update `GLOSSARY.md`, `README.md`, `FEATURES.md`, and `docs/index.html`. Done when: site tests pass.',
+      '6. **Author dedicated tests.** Create `tests/sdw_llm_profiles.test.cjs`. Done when: tests pass.'
+    ],
+    exactFiles: [
+      'skills/sdw-config/scripts/llm_config.cjs',
+      'skills/sdw-config/scripts/sdw_config.cjs',
+      'skills/sdw-config/references/config.schema.json',
+      '.sdw/config.schema.json',
+      '.sdw/config.json',
+      'skills/sdw-run/scripts/sdw_run.cjs',
+      'skills/sdw-config/SKILL.md',
+      'skills/sdw-config/references/config_spec.md',
+      'skills/sdw-config/references/llm_config_migration.md',
+      'GLOSSARY.md',
+      'README.md',
+      'FEATURES.md',
+      'docs/index.html',
+      'tests/sdw_llm_profiles.test.cjs'
+    ]
+  });
+}
+
+test('AC3: dag preview keeps 00199-shaped write sets valid and covered', () => {
+  const plan = runPreview(build199ShapedFixture(), '00999-00199-shaped-dag-preview');
+
+  assert.ok(!plan.refused, `00199-shaped preview must plan without refusal: ${plan.error || ''}`);
+  assertCoverageAssigned(plan);
+  assertValidWriteSets(plan);
+
+  const implTasks = (plan.tasks || []).filter((task) => task.role !== 'test_author');
+  const files = allWriteSets(plan);
+  for (const required of [
+    'skills/sdw-run/scripts/harness_adapters.cjs',
+    'skills/sdw-config/scripts/sdw_config.cjs',
+    'FEATURES.md'
+  ]) {
+    assert.ok(files.includes(required), `${required} must stay in a task write set`);
+  }
+
+  const ac6Tasks = implTasks.filter((task) => (task.coveredAcs || []).includes('AC6'));
+  assert.ok(ac6Tasks.length > 0, 'plan carries the task covering AC6');
+  assert.ok(
+    ac6Tasks.some((task) => (task.targetFiles || []).includes('skills/sdw-run/scripts/harness_adapters.cjs')),
+    'harness_adapters.cjs stays in its matching AC6 task write set'
+  );
+
+  const ac11Tasks = implTasks.filter((task) => (task.coveredAcs || []).includes('AC11'));
+  assert.ok(ac11Tasks.length > 0, 'plan carries the task covering AC11');
+  assert.ok(
+    ac11Tasks.some((task) => (task.targetFiles || []).includes('skills/sdw-config/scripts/sdw_config.cjs')),
+    'sdw_config.cjs stays in its matching AC11 task write set'
+  );
+});
+
+test('AC3: dag preview keeps 00200-shaped Exact files covered in their matching task write sets', () => {
+  const plan = runPreview(build200ShapedFixture(), '00999-00200-shaped-dag-preview');
+
+  assert.ok(!plan.refused, `00200-shaped preview must plan without refusal: ${plan.error || ''}`);
+  assertCoverageAssigned(plan);
+  assertValidWriteSets(plan);
+
+  const implTasks = (plan.tasks || []).filter((task) => task.role !== 'test_author');
+  const files = allWriteSets(plan);
+  for (const required of [
+    'skills/sdw-config/scripts/sdw_config.cjs',
+    'GLOSSARY.md',
+    'README.md',
+    'FEATURES.md'
+  ]) {
+    assert.ok(files.includes(required), `${required} must stay in a task write set`);
+  }
+
+  const ac14Tasks = implTasks.filter((task) => (task.coveredAcs || []).includes('AC14'));
+  assert.ok(ac14Tasks.length > 0, 'plan carries the task covering AC14');
+  for (const doc of ['GLOSSARY.md', 'README.md', 'FEATURES.md']) {
+    assert.ok(
+      ac14Tasks.some((task) => (task.targetFiles || []).includes(doc)),
+      `${doc} stays in its matching AC14 task write set`
+    );
+  }
+
+  const ac2Tasks = implTasks.filter((task) => (task.coveredAcs || []).includes('AC2'));
+  assert.ok(ac2Tasks.length > 0, 'plan carries the task covering AC2');
+  assert.ok(
+    ac2Tasks.some((task) => (task.targetFiles || []).includes('skills/sdw-config/scripts/sdw_config.cjs')),
+    'sdw_config.cjs stays in its matching AC2 task write set'
+  );
+});
+
+// ------------------------------------------------------------------ AC4 ---
+
+function buildInlineExactSpec({ slug, criteria, inlineExactFiles }) {
+  return [
+    '---',
+    `slug: ${slug}`,
+    `title: "${slug}"`,
+    '---',
+    '# Specification',
+    '',
+    '### Acceptance Criteria',
+    ...criteria,
+    '',
+    `Exact files and symbols: ${inlineExactFiles.map((file) => `\`${file}\``).join(', ')}.`,
+    ''
+  ].join('\n');
+}
+
+test('AC4: an unassignable inline-declared Exact file refuses exact-files-uncovered naming the path', () => {
+  const slug = '00999-ac4-inline-uncovered';
+  const target = 'skills/sdw-config/scripts/sdw_config.cjs';
+  const uncovered = '.sdw/config.json';
+  const content = buildInlineExactSpec({
+    slug,
+    criteria: [`- AC1: The system shall update \`${target}\`.`],
+    inlineExactFiles: [target, uncovered]
+  });
+
+  const plan = dagPlanner.generateDagPlan(content, {
+    slug,
+    blueprint: { targetFiles: [target] },
+    targetRoot: REPO_ROOT,
+    segregateTests: false,
+    quiet: true
+  });
+
+  assert.equal(plan.refused, true, 'an unassigned, unwaived Exact path refuses the plan');
+  assert.equal(plan.reason, 'exact-files-uncovered', 'the refusal preserves the 00169 coverage reason');
+  assert.equal(plan.error, `Exact files in no task write set: ${uncovered}`, 'the refusal names the Exact path');
+  assert.deepEqual(plan.missingExactFiles, [uncovered], 'missingExactFiles pins the uncovered path');
+  assert.deepEqual(plan.exactFileCoverage.uncovered, [uncovered], 'coverage records the uncovered path');
+  assert.deepEqual(plan.tasks, [], 'no task is dispatched from a refused coverage plan');
+  assert.equal(
+    plan.declaration,
+    'assign each Exact path to a task write set or split the specification',
+    'the refusal keeps the 00169 assign-or-split declaration'
+  );
+
+  const undiscovered = plan.exactFileCoverage.entries.find((entry) => entry.path === uncovered);
+  assert.ok(undiscovered, 'coverage table carries a row for the uncovered path');
+  assert.equal(undiscovered.status, 'uncovered', 'the row status is uncovered');
+  assert.deepEqual(undiscovered.tasks, [], 'the uncovered path names no assigning task');
+  assert.equal('waiverReason' in undiscovered, false, 'no waiver applies to the refused path');
+  assert.equal('advisories' in plan.exactFileCoverage, false, 'no advisory replaces the fail-closed refusal');
+});
+
+test('AC4: section-declared own-spec and state Exact paths stay unassignable and refuse exact-files-uncovered', () => {
+  const slug = '00999-ac4-own-spec';
+  const target = 'skills/sdw-config/scripts/sdw_config.cjs';
+  const ownSpec = `.sdw/specs/${slug}.md`;
+  const statePath = '.sdw/state/00999-ac4-own-spec.state.json';
+  const content = buildSpec({
+    slug,
+    criteria: [`- AC1: The system shall update \`${target}\`.`],
+    exactFiles: [target, ownSpec, statePath]
+  });
+
+  const plan = dagPlanner.generateDagPlan(content, {
+    slug,
+    blueprint: { targetFiles: [target] },
+    targetRoot: REPO_ROOT,
+    segregateTests: false,
+    quiet: true
+  });
+
+  assert.equal(plan.refused, true, 'genuinely unassignable paths cannot be covered by an overflow task');
+  assert.equal(plan.reason, 'exact-files-uncovered', 'the refusal reports exact-files-uncovered');
+  assert.deepEqual(plan.missingExactFiles, [ownSpec, statePath], 'the refusal names both unassignable paths in order');
+  assert.equal(
+    plan.error,
+    `Exact files in no task write set: ${ownSpec}, ${statePath}`,
+    'the refusal message pins both paths'
+  );
+  assert.deepEqual(plan.exactFileCoverage.uncovered, [ownSpec, statePath], 'coverage records both uncovered paths');
+  assert.deepEqual(plan.tasks, [], 'no task is dispatched when an unassignable Exact path remains');
+
+  const targetEntry = plan.exactFileCoverage.entries.find((entry) => entry.path === target);
+  assert.ok(targetEntry, 'the assignable declared path still has a coverage row');
+  assert.equal(targetEntry.status, 'assigned', 'the assignable path is assigned');
+  assert.ok(targetEntry.tasks.length > 0, 'the assignable path names its task');
+  for (const uncoveredPath of [ownSpec, statePath]) {
+    const entry = plan.exactFileCoverage.entries.find((candidate) => candidate.path === uncoveredPath);
+    assert.ok(entry, `coverage row exists for ${uncoveredPath}`);
+    assert.equal(entry.status, 'uncovered', `${uncoveredPath} is uncovered`);
+    assert.equal('waiverReason' in entry, false, `${uncoveredPath} carries no waiver`);
+  }
+});
+
+// ------------------------------------------------------------------ AC5 ---
+
+function ac5Content({ slug, withDeclarations = false }) {
+  const target = 'skills/sdw-config/scripts/sdw_config.cjs';
+  if (withDeclarations) {
+    return buildSpec({
+      slug,
+      criteria: [`- AC1: The system shall update \`${target}\`.`],
+      exactFiles: [target, 'AGENTS.md'],
+      body: [
+        '## Notes',
+        '',
+        'Prose-only mentions of `README.md` and `skills/sdw-spec/scripts/validate_spec.cjs` stay out of write sets.',
+        ''
+      ]
+    });
+  }
+  return buildSpec({
+    slug,
+    criteria: [`- AC1: The system shall update \`${target}\`.`],
+    body: [
+      '## Architectural Design',
+      '',
+      `The diagnostic probe \`${CODE_EXPRESSION})\` is prose only.`,
+      'Historical prose mentions `AGENTS.md`, `README.md`, and `skills/sdw-retro/scripts/find_session_transcript.cjs`.',
+      '',
+      '### Validation commands',
+      '',
+      '- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`',
+      ''
+    ]
+  });
+}
+
+test('AC5: prose-only and validation-only mentions never enter any task write set', () => {
+  const slug = '00999-ac5-prose-exclusion';
+  const target = 'skills/sdw-config/scripts/sdw_config.cjs';
+  const forbidden = [
+    'AGENTS.md',
+    'README.md',
+    'skills/sdw-retro/scripts/find_session_transcript.cjs',
+    'skills/sdw-rules/scripts/sdw_rules.cjs'
+  ];
+  const content = ac5Content({ slug });
+
+  const plan = dagPlanner.generateDagPlan(content, {
+    slug,
+    blueprint: { targetFiles: [target] },
+    targetRoot: REPO_ROOT,
+    segregateTests: false,
+    quiet: true
+  });
+
+  assert.notEqual(plan.refused, true, `declared target must keep the plan runnable: ${plan.error || ''}`);
+  const files = allWriteSets(plan);
+  assert.ok(files.includes(target), 'the AC-declared path stays in a write set');
+  for (const pathEntry of forbidden) {
+    assert.ok(!files.includes(pathEntry), `prose/validation-only path must stay out of write sets: ${pathEntry}`);
+  }
+  assertValidWriteSets(plan);
+});
+
+test('AC5: dag preview excludes prose-only and validation-only mentions from write sets', () => {
+  const slug = '00999-ac5-preview-exclusion';
+  const target = 'skills/sdw-config/scripts/sdw_config.cjs';
+  const forbidden = [
+    'AGENTS.md',
+    'README.md',
+    'skills/sdw-retro/scripts/find_session_transcript.cjs',
+    'skills/sdw-rules/scripts/sdw_rules.cjs'
+  ];
+  const plan = runPreview(ac5Content({ slug }), slug);
+
+  assert.ok(!plan.refused, `preview must plan the prose-only fixture: ${plan.error || ''}`);
+  const files = allWriteSets(plan);
+  assert.ok(files.includes(target), 'the AC-declared path stays in the preview write sets');
+  for (const pathEntry of forbidden) {
+    assert.ok(!files.includes(pathEntry), `preview write sets must exclude prose/validation-only path: ${pathEntry}`);
+  }
+  assertValidWriteSets(plan);
+});
+
+test('AC5: a path declared under Exact files stays in its covering task while prose-only paths stay out', () => {
+  const slug = '00999-ac5-declared-exact';
+  const target = 'skills/sdw-config/scripts/sdw_config.cjs';
+  const content = ac5Content({ slug, withDeclarations: true });
+
+  const plan = dagPlanner.generateDagPlan(content, {
+    slug,
+    blueprint: { targetFiles: [target] },
+    targetRoot: REPO_ROOT,
+    segregateTests: false,
+    quiet: true
+  });
+
+  assert.notEqual(plan.refused, true, `declared Exact paths must plan: ${plan.error || ''}`);
+  const files = allWriteSets(plan);
+  assert.ok(files.includes('AGENTS.md'), 'declared AGENTS.md lands in a covering task write set');
+  assert.ok(!files.includes('README.md'), 'prose-only README.md stays out');
+  assert.ok(!files.includes('skills/sdw-spec/scripts/validate_spec.cjs'), 'prose-only validate_spec.cjs stays out');
+  assertValidWriteSets(plan);
+
+  const entry = plan.exactFileCoverage.entries.find((candidate) => candidate.path === 'AGENTS.md');
+  assert.ok(entry, 'AGENTS.md has an Exact-files coverage row');
+  assert.equal(entry.status, 'assigned', 'declared AGENTS.md is assigned');
+  assert.ok(Array.isArray(entry.tasks) && entry.tasks.length > 0, 'AGENTS.md names its assigning task');
+  for (const taskId of entry.tasks) {
+    const task = plan.tasks.find((candidate) => candidate.id === taskId);
+    assert.ok(task, `assigning task ${taskId} exists`);
+    assert.ok((task.targetFiles || []).includes('AGENTS.md'), `${taskId} carries AGENTS.md`);
+  }
+});
+
+test('AC5: a path declared in an ordered step stays in its ordered-step task while prose-only paths stay out', () => {
+  const slug = '00999-ac5-declared-ordered';
+  const target = 'skills/sdw-config/scripts/sdw_config.cjs';
+  const content = buildSpec({
+    slug,
+    criteria: [`- AC1: The system shall update \`${target}\`.`],
+    orderedSteps: [
+      '1. **Document the contract.** Update `AGENTS.md` with the widget contract. Done when: docs match the contract.'
+    ],
+    body: ['## Notes', '', 'Prose-only mention of `README.md` stays out of write sets.', '']
+  });
+
+  const plan = dagPlanner.generateDagPlan(content, {
+    slug,
+    blueprint: { targetFiles: [target] },
+    targetRoot: REPO_ROOT,
+    segregateTests: false,
+    quiet: true
+  });
+
+  assert.notEqual(plan.refused, true, `ordered-step deliverable must plan: ${plan.error || ''}`);
+  const files = allWriteSets(plan);
+  assert.ok(files.includes('AGENTS.md'), 'ordered-step AGENTS.md lands in its task write set');
+  assert.ok(!files.includes('README.md'), 'prose-only README.md stays out');
+  assertValidWriteSets(plan);
+
+  const orderedTask = (plan.tasks || []).find((task) => task.orderedStepNumber === 1);
+  assert.ok(orderedTask, 'the ordered-step task exists');
+  assert.ok((orderedTask.targetFiles || []).includes('AGENTS.md'), 'the ordered-step task owns AGENTS.md');
+});
+
+// ------------------------------------------------------------------ AC6 ---
+
+test('AC6: planner defaults stay exactly maxUnits 5, maxAcsPerUnit 5, and maxFilesPerUnit 3', () => {
+  assert.deepEqual(
+    dagPlanner.DEFAULT_DAG_THRESHOLDS,
+    { maxUnits: 5, maxAcsPerUnit: 5, maxFilesPerUnit: 3 },
+    'DEFAULT_DAG_THRESHOLDS pins the unmodified default caps'
+  );
+  assert.deepEqual(
+    dagPlanner.resolveDagThresholds({}),
+    { maxUnits: 5, maxAcsPerUnit: 5, maxFilesPerUnit: 3 },
+    'absent dag config resolves to the exact default caps'
+  );
+  assert.deepEqual(
+    dagPlanner.resolveDagThresholds({ dag: {} }),
+    { maxUnits: 5, maxAcsPerUnit: 5, maxFilesPerUnit: 3 },
+    'an empty dag object preserves every default cap'
+  );
+});
+
+test('AC6: the 00200-shaped fixture plans at unmodified default caps without raising them', () => {
+  const slug = '00999-00200-shaped-dag-preview';
+  const before = { ...dagPlanner.DEFAULT_DAG_THRESHOLDS };
+  const plan = dagPlanner.generateDagPlan(build200ShapedFixture(), {
+    slug,
+    targetRoot: REPO_ROOT,
+    segregateTests: false,
+    quiet: true
+  });
+
+  assert.notEqual(plan.refused, true, `00200-shaped fixture must plan at defaults: ${plan.error || ''}`);
+  assertCoverageAssigned(plan);
+  assert.ok(
+    (plan.tasks || []).length <= dagPlanner.DEFAULT_DAG_THRESHOLDS.maxUnits,
+    'the default plan stays within the default maxUnits cap'
+  );
+  assert.deepEqual(
+    dagPlanner.DEFAULT_DAG_THRESHOLDS,
+    before,
+    'planning never mutates the default cap values'
+  );
+  assert.deepEqual(before, { maxUnits: 5, maxAcsPerUnit: 5, maxFilesPerUnit: 3 }, 'default caps are pinned');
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
- Recorded gate: status passed; scope affected; selected suites ; total tests 169; duration 196417 ms.
- Do not rerun the full test suite. You may run affected or targeted suites only.
