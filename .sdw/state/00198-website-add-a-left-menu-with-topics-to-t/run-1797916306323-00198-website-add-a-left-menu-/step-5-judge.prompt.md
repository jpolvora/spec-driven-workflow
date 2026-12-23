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

# Conformance judge — 00198-website-add-a-left-menu-with-topics-to-t

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (6)
- AC1: When `node scripts/build-site.cjs` runs with constitution sources present, the system shall generate `docs/constitution.html` containing a left navigation menu listing constitution topics as in-page anchor links.
- AC2: The system shall assign a stable `id` attribute to each heading rendered from the constitution sources so that every topic link resolves to an existing element on the page.
- AC3: When a topic link is followed, the system shall target the heading whose `id` matches the link fragment, with no broken or duplicate anchors.
- AC4: The system shall keep the existing back-to-main-page links and main-page constitution link working with relative URLs.
- AC5: The system shall add no new runtime npm dependencies and shall pass the full test suite (`npm test` on Node 22).
- AC6: The system shall keep the committed page byte-identical to a fresh render of the current sources, so the freshness and equality site tests pass.

## Code diff (5 file(s), 198034 byte(s), TRUNCATED)

### Touched files
- .sdw/specs/index.specs.md
- bin/review-dry-run.cjs
- docs/constitution.html
- scripts/build-site.cjs
- tests/sdw_site.test.cjs

```diff
diff --git a/.sdw/specs/index.specs.md b/.sdw/specs/index.specs.md
index 4d114bd..636ecce 100644
--- a/.sdw/specs/index.specs.md
+++ b/.sdw/specs/index.specs.md
@@ -195,6 +195,7 @@ Central repository index tracking specification lifecycle states, metadata, and
 | 00195 | 00195-fix-sdw-spec-generator-generated-specs-m | fix(sdw-spec generator): generated specs must be right at generation, not fail validation later | completed | medium | local | 2026-12-21 | PASS | - |
 | 00196 | 00196-fix-sdw-run-enforce-spec-declared-test-o | fix(sdw-run): enforce spec-declared test obligations and exact-files list parsing | completed | medium | local | 2026-12-21 | PASS | - |
 | 00197 | 00197-us-317-feat-sdw-ship-pr-surface-live-pr | feat(sdw-ship-pr): surface live progress while the code-review subagent runs (verbosity + pollable output) | completed | medium | github | 2026-12-21 | PASS | - |
+| 00198 | 00198-website-add-a-left-menu-with-topics-to-t | Website: add a left menu with topics to the constitution page | pending | medium | local | 2026-12-22 | PASS | - |
 
 ## Lean-Core Cut (2026-10-25)
 
diff --git a/bin/review-dry-run.cjs b/bin/review-dry-run.cjs
index ebb29a1..081d9d9 100644
--- a/bin/review-dry-run.cjs
+++ b/bin/review-dry-run.cjs
@@ -37,6 +37,7 @@ function resolveReviewerConfig(env = process.env) {
   const variant = String(env.AGENTIC_CODE_REVIEWERS_VARIANT || DEFAULT_VARIANT).trim() || DEFAULT_VARIANT;
   const targetBranch =
     String(env.AGENTIC_CODE_REVIEWERS_TARGET_BRANCH || DEFAULT_TARGET_BRANCH).trim() || DEFAULT_TARGET_BRANCH;
+  const sourceBranch = String(env.AGENTIC_CODE_REVIEWERS_SOURCE_BRANCH || '').trim();
   const ref = String(env.AGENTIC_CODE_REVIEWERS_REF || REVIEWER_DEFAULT_REF).trim() || REVIEWER_DEFAULT_REF;
   if (!/^[A-Za-z0-9._/-]+$/.test(ref) || ref.includes('..')) {
     throw new Error(`Invalid AGENTIC_CODE_REVIEWERS_REF: "${ref}".`);
@@ -46,7 +47,7 @@ function resolveReviewerConfig(env = process.env) {
   if (!String(env[credential] || '').trim()) {
     throw new Error(`${credential} is required for reviewer engine ${engine}`);
   }
-  return { requestedEngine, engine, model, variant, targetBranch, ref, sha256 };
+  return { requestedEngine, engine, model, variant, targetBranch, sourceBranch, ref, sha256 };
 }
 
 function resolveReviewerUrl(config) {
@@ -54,7 +55,7 @@ function resolveReviewerUrl(config) {
 }
 
 function buildReviewerArgs(config) {
-  return [
+  const args = [
     '--engine', config.engine,
     '--model', config.model,
     '--variant', config.variant,
@@ -65,6 +66,10 @@ function buildReviewerArgs(config) {
     '--score-min', SCORE_MIN,
     '--include-patterns', INCLUDE_PATTERNS,
   ];
+  if (config.sourceBranch) {
+    args.push('--source-branch', config.sourceBranch);
+  }
+  return args;
 }
 
 function readVersion(binary) {
@@ -137,6 +142,8 @@ function buildReviewerEnv(config, pinned, env = process.env) {
       String(env.AGENTIC_CODE_REVIEWERS_TIMEOUT_MS || '').trim() || DEFAULT_TIMEOUT_MS,
     AGENTIC_CODE_REVIEWERS_MAX_ROUNDS:
       String(env.AGENTIC_CODE_REVIEWERS_MAX_ROUNDS || '').trim() || DEFAULT_MAX_ROUNDS,
+    AGENTIC_CODE_REVIEWERS_VERBOSE:
+      String(env.AGENTIC_CODE_REVIEWERS_VERBOSE || '').trim() || 'true',
   };
   if (pinned) {
     next.AGENTIC_CODE_REVIEWERS_OPENCODE_V2_BIN = pinned.bin;
diff --git a/docs/constitution.html b/docs/constitution.html
index 0960f7c..651305c 100644
--- a/docs/constitution.html
+++ b/docs/constitution.html
@@ -6,43 +6,257 @@
   <title>Product Constitution — Spec-Driven Workflow</title>
   <link rel="stylesheet" href="assets/css/style.css">
   <style>
-    main { max-width: var(--content-width, 1120px); margin: 0 auto; padding: 2rem 1rem 4rem; }
+    .constitution-layout { display: grid; grid-template-columns: 220px 1fr; gap: 2rem; max-width: var(--content-width, 1120px); margin: 0 auto; padding: 2rem 1rem 4rem; }
+    .constitution-sidebar { position: sticky; top: 1rem; align-self: start; }
+    .constitution-sidebar nav a { display: block; margin: 0.25rem 0; }
+    .constitution-sidebar nav a { text-decoration: none; }
+    main { min-width: 0; }
     table { border-collapse: collapse; width: 100%; margin: 1rem 0; }
     th, td { border: 1px solid var(--border-default, #94a3b8); padding: 0.4rem 0.6rem; text-align: left; vertical-align: top; }
     pre { overflow-x: auto; padding: 1rem; }
+    @media (max-width: 768px) { .constitution-layout { grid-template-columns: 1fr; } .constitution-sidebar { position: static; } }
   </style>
 </head>
 <body>
-<main>
-<p><a href="./index.html">Back to main page</a></p>
-<h1>Product Constitution — spec-driven-workflow</h1>
+<div class="constitution-layout">
+  <aside class="constitution-sidebar">
+    <nav aria-label="Constitution topics">
+      <a href="#product-constitution-spec-driven-workflow">Product Constitution — spec-driven-workflow</a>
+      <a href="#project-summary">Project summary</a>
+      <a href="#project-architecture">Project architecture</a>
+      <a href="#areas">Areas</a>
+      <a href="#implemented-specs">Implemented specs</a>
+      <a href="#delivered-features">Delivered features</a>
+      <a href="#area-agent-entrypoints">Area — agent-entrypoints</a>
+      <a href="#current-state">Current state</a>
+      <a href="#acceptance-criteria">Acceptance criteria</a>
+      <a href="#architecture-stack">Architecture &amp; stack</a>
+      <a href="#business-rules">Business rules</a>
+      <a href="#features-behavior">Features / behavior</a>
+      <a href="#data-state">Data &amp; state</a>
+      <a href="#configuration">Configuration</a>
+      <a href="#interfaces">Interfaces</a>
+      <a href="#constraints">Constraints</a>
+      <a href="#vocabulary">Vocabulary</a>
+      <a href="#delivered-features-2">Delivered features</a>
+      <a href="#area-general">Area — general</a>
+      <a href="#current-state-2">Current state</a>
+      <a href="#requirements">Requirements</a>
+      <a href="#acceptance-criteria-2">Acceptance criteria</a>
+      <a href="#architecture-stack-2">Architecture &amp; stack</a>
+      <a href="#features-behavior-2">Features / behavior</a>
+      <a href="#configuration-2">Configuration</a>
+      <a href="#interfaces-2">Interfaces</a>
+      <a href="#business-rules-2">Business rules</a>
+      <a href="#data-state-2">Data &amp; state</a>
+      <a href="#constraints-2">Constraints</a>
+      <a href="#vocabulary-2">Vocabulary</a>
+      <a href="#delivered-features-3">Delivered features</a>
+      <a href="#area-packaging">Area — packaging</a>
+      <a href="#current-state-3">Current state</a>
+      <a href="#acceptance-criteria-3">Acceptance criteria</a>
+      <a href="#architecture-stack-3">Architecture &amp; stack</a>
+      <a href="#business-rules-3">Business rules</a>
+      <a href="#features-behavior-3">Features / behavior</a>
+      <a href="#data-state-3">Data &amp; state</a>
+      <a href="#configuration-3">Configuration</a>
+      <a href="#interfaces-3">Interfaces</a>
+      <a href="#constraints-3">Constraints</a>
+      <a href="#vocabulary-3">Vocabulary</a>
+      <a href="#delivered-features-4">Delivered features</a>
+      <a href="#area-review-quality">Area — review-quality</a>
+      <a href="#current-state-4">Current state</a>
+      <a href="#acceptance-criteria-4">Acceptance criteria</a>
+      <a href="#architecture-stack-4">Architecture &amp; stack</a>
+      <a href="#business-rules-4">Business rules</a>
+      <a href="#features-behavior-4">Features / behavior</a>
+      <a href="#data-state-4">Data &amp; state</a>
+      <a href="#configuration-4">Configuration</a>
+      <a href="#interfaces-4">Interfaces</a>
+      <a href="#constraints-4">Constraints</a>
+      <a href="#vocabulary-4">Vocabulary</a>
+      <a href="#delivered-features-5">Delivered features</a>
+      <a href="#area-scm">Area — scm</a>
+      <a href="#current-state-5">Current state</a>
+      <a href="#requirements-2">Requirements</a>
+      <a href="#acceptance-criteria-5">Acceptance criteria</a>
+      <a href="#architecture-stack-5">Architecture &amp; stack</a>
+      <a href="#features-behavior-5">Features / behavior</a>
+      <a href="#configuration-5">Configuration</a>
+      <a href="#business-rules-5">Business rules</a>
+      <a href="#data-state-5">Data &amp; state</a>
+      <a href="#interfaces-5">Interfaces</a>
+      <a href="#constraints-5">Constraints</a>
+      <a href="#vocabulary-5">Vocabulary</a>
+      <a href="#delivered-features-6">Delivered features</a>
+      <a href="#area-sdw-batch">Area — sdw-batch</a>
+      <a href="#current-state-6">Current state</a>
+      <a href="#requirements-3">Requirements</a>
+      <a href="#acceptance-criteria-6">Acceptance criteria</a>
+      <a href="#architecture-stack-6">Architecture &amp; stack</a>
+      <a href="#features-behavior-6">Features / behavior</a>
+      <a href="#configuration-6">Configuration</a>
+      <a href="#interfaces-6">Interfaces</a>
+      <a href="#business-rules-6">Business rules</a>
+      <a href="#data-state-6">Data &amp; state</a>
+      <a href="#constraints-6">Constraints</a>
+      <a href="#vocabulary-6">Vocabulary</a>
+      <a href="#delivered-features-7">Delivered features</a>
+      <a href="#area-sdw-changelog">Area — sdw-changelog</a>
+      <a href="#current-state-7">Current state</a>
+      <a href="#acceptance-criteria-7">Acceptance criteria</a>
+      <a href="#architecture-stack-7">Architecture &amp; stack</a>
+      <a href="#business-rules-7">Business rules</a>
+      <a href="#features-behavior-7">Features / behavior</a>
+      <a href="#data-state-7">Data &amp; state</a>
+      <a href="#configuration-7">Configuration</a>
+      <a href="#interfaces-7">Interfaces</a>
+      <a href="#constraints-7">Constraints</a>
+      <a href="#vocabulary-7">Vocabulary</a>
+      <a href="#delivered-features-8">Delivered features</a>
+      <a href="#area-sdw-config">Area — sdw-config</a>
+      <a href="#current-state-8">Current state</a>
+      <a href="#architecture-stack-8">Architecture &amp; stack</a>
+      <a href="#business-rules-8">Business rules</a>
+      <a href="#features-behavior-8">Features / behavior</a>
+      <a href="#data-state-8">Data &amp; state</a>
+      <a href="#configuration-8">Configuration</a>
+      <a href="#interfaces-8">Interfaces</a>
+      <a href="#constraints-8">Constraints</a>
+      <a href="#vocabulary-8">Vocabulary</a>
+      <a href="#delivered-features-9">Delivered features</a>
+      <a href="#area-sdw-fixer">Area — sdw-fixer</a>
+      <a href="#current-state-9">Current state</a>
+      <a href="#acceptance-criteria-8">Acceptance criteria</a>
+      <a href="#architecture-stack-9">Architecture &amp; stack</a>
+      <a href="#business-rules-9">Business rules</a>
+      <a href="#features-behavior-9">Features / behavior</a>
+      <a href="#data-state-9">Data &amp; state</a>
+      <a href="#configuration-9">Configuration</a>
+      <a href="#interfaces-9">Interfaces</a>
+      <a href="#constraints-9">Constraints</a>
+      <a href="#vocabulary-9">Vocabulary</a>
+      <a href="#delivered-features-10">Delivered features</a>
+      <a href="#area-sdw-memory">Area — sdw-memory</a>
+      <a href="#current-state-10">Current state</a>
+      <a href="#acceptance-criteria-9">Acceptance criteria</a>
+      <a href="#architecture-stack-10">Architecture &amp; stack</a>
+      <a href="#business-rules-10">Business rules</a>
+      <a href="#features-behavior-10">Features / behavior</a>
+      <a href="#data-state-10">Data &amp; state</a>
+      <a href="#configuration-10">Configuration</a>
+      <a href="#interfaces-10">Interfaces</a>
+      <a href="#constraints-10">Constraints</a>
+      <a href="#vocabulary-10">Vocabulary</a>
+      <a href="#delivered-features-11">Delivered features</a>
+      <a href="#area-sdw-project">Area — sdw-project</a>
+      <a href="#current-state-11">Current state</a>
+      <a href="#acceptance-criteria-10">Acceptance criteria</a>
+      <a href="#architecture-stack-11">Architecture &amp; stack</a>
+      <a href="#business-rules-11">Business rules</a>
+      <a href="#features-behavior-11">Features / behavior</a>
+      <a href="#data-state-11">Data &amp; state</a>
+      <a href="#configuration-11">Configuration</a>
+      <a href="#interfaces-11">Interfaces</a>
+      <a href="#constraints-11">Constraints</a>
+      <a href="#vocabulary-11">Vocabulary</a>
+      <a href="#delivered-features-12">Delivered features</a>
+      <a href="#area-sdw-retro">Area — sdw-retro</a>
+      <a href="#current-state-12">Current state</a>
+      <a href="#requirements-4">Requirements</a>
+      <a href="#acceptance-criteria-11">Acceptance criteria</a>
+      <a href="#architecture-stack-12">Architecture &amp; stack</a>
+      <a href="#configuration-12">Configuration</a>
+      <a href="#interfaces-12">Interfaces</a>
+      <a href="#business-rules-12">Business rules</a>
+      <a href="#features-behavior-12">Features / behavior</a>
+      <a href="#data-state-12">Data &amp; state</a>
+      <a href="#constraints-12">Constraints</a>
+      <a href="#vocabulary-12">Vocabulary</a>
+      <a href="#delivered-features-13">Delivered features</a>
+      <a href="#area-sdw-run">Area — sdw-run</a>
+      <a href="#current-state-13">Current state</a>
+      <a href="#requirements-5">Requirements</a>
+      <a href="#acceptance-criteria-12">Acceptance criteria</a>
+      <a href="#architecture-stack-13">Architecture &amp; stack</a>
+      <a href="#features-behavior-13">Features / behavior</a>
+      <a href="#configuration-13">Configuration</a>
+      <a href="#interfaces-13">Interfaces</a>
+      <a href="#business-rules-13">Business rules</a>
+      <a href="#data-state-13">Data &amp; state</a>
+      <a href="#constraints-13">Constraints</a>
+      <a href="#vocabulary-13">Vocabulary</a>
+      <a href="#delivered-features-14">Delivered features</a>
+      <a href="#area-sdw-security-checks">Area — sdw-security-checks</a>
+      <a href="#current-state-14">Current state</a>
+      <a href="#acceptance-criteria-13">Acceptance criteria</a>
+      <a href="#architecture-stack-14">Architecture &amp; stack</a>
+      <a href="#business-rules-14">Business rules</a>
+      <a href="#features-behavior-14">Features / behavior</a>
+      <a href="#data-state-14">Data &amp; state</a>
+      <a href="#configuration-14">Configuration</a>
+      <a href="#interfaces-14">Interfaces</a>
+      <a href="#constraints-14">Constraints</a>
+      <a href="#vocabulary-14">Vocabulary</a>
+      <a href="#delivered-features-15">Delivered features</a>
+      <a href="#area-sdw-ship-pr">Area — sdw-ship-pr</a>
+      <a href="#current-state-15">Current state</a>
+      <a href="#requirements-6">Requirements</a>
+      <a href="#acceptance-criteria-14">Acceptance criteria</a>
+      <a href="#architecture-stack-15">Architecture &amp; stack</a>
+      <a href="#features-behavior-15">Features / behavior</a>
+      <a href="#configuration-15">Configuration</a>
+      <a href="#interfaces-15">Interfaces</a>
+      <a href="#business-rules-15">Business rules</a>
+      <a href="#data-state-15">Data &amp; state</a>
+      <a href="#constraints-15">Constraints</a>
+      <a href="#vocabulary-15">Vocabulary</a>
+      <a href="#delivered-features-16">Delivered features</a>
+      <a href="#area-sdw-spec">Area — sdw-spec</a>
+      <a href="#current-state-16">Current state</a>
+      <a href="#requirements-7">Requirements</a>
+      <a href="#acceptance-criteria-15">Acceptance criteria</a>
+      <a href="#architecture-stack-16">Architecture &amp; stack</a>
+      <a href="#business-rules-16">Business rules</a>
+      <a href="#features-behavior-16">Features / behavior</a>
+      <a href="#data-state-16">Data &amp; state</a>
+      <a href="#configuration-16">Configuration</a>
+      <a href="#interfaces-16">Interfaces</a>
+      <a href="#constraints-16">Constraints</a>
+      <a href="#vocabulary-16">Vocabulary</a>
+      <a href="#delivered-features-17">Delivered features</a>
+    </nav>
+  </aside>
+  <main>
+    <p><a href="./index.html">Back to main page</a></p>
+<h1 id="product-constitution-spec-driven-workflow">Product Constitution — spec-driven-workflow</h1>
 <ul>
 <li>Updated: 2026-12-21 · Specs folded: 160 · Areas: 16</li>
 </ul>
-<h2>Project summary</h2>
+<h2 id="project-summary">Project summary</h2>
 <p>The product is currently delivered by 160 implemented specification(s) across 16 area(s): sdw-run, sdw-spec, agent-entrypoints, packaging, sdw-security-checks, scm, sdw-ship-pr, review-quality, general, sdw-fixer, sdw-memory, sdw-changelog, sdw-batch, sdw-retro, sdw-project, sdw-config.</p>
-<h2>Project architecture</h2>
+<h2 id="project-architecture">Project architecture</h2>
 <ul>
 <li>Current stack choice: Node.js &gt;=22.20.0 &lt;23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.</li>
 <li>Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.</li>
 </ul>
-<h2>Areas</h2>
+<h2 id="areas">Areas</h2>
 <table>
 <thead><tr><th>Area</th><th>Summary</th><th>Specs</th><th>Details</th></tr></thead>
 <tbody><tr><td>sdw-run</td><td>sdw-run executes exactly one specification through an eight-step, state-backed</td><td>45</td><td>area-sdw-run.md</td></tr><tr><td>sdw-spec</td><td>sdw-spec owns the specification lifecycle: authoring, validation, registry</td><td>11</td><td>area-sdw-spec.md</td></tr><tr><td>agent-entrypoints</td><td>agent-entrypoints is the always-loaded front door of SDW: sdw-router routes each</td><td>2</td><td>area-agent-entrypoints.md</td></tr><tr><td>packaging</td><td>packaging keeps SDW distributable as plain Markdown and Node.js files, installable</td><td>2</td><td>area-packaging.md</td></tr><tr><td>sdw-security-checks</td><td>sdw-security-checks is a deterministic, standard-library-only pre-commit scanner for</td><td>1</td><td>area-sdw-security-checks.md</td></tr><tr><td>scm</td><td>scm is the explicit source-control surface: one configured provider drives GitHub or</td><td>7</td><td>area-scm.md</td></tr><tr><td>sdw-ship-pr</td><td>sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing,</td><td>13</td><td>area-sdw-ship-pr.md</td></tr><tr><td>review-quality</td><td>review-quality is sdw-code-review, the standalone deep reviewer for committed and</td><td>1</td><td>area-review-quality.md</td></tr><tr><td>general</td><td>general collects cross-cutting execution controls that no single sdw-* skill token</td><td>47</td><td>area-general.md</td></tr><tr><td>sdw-fixer</td><td>sdw-fixer is the single remediation authority for review, verification, and ship</td><td>1</td><td>area-sdw-fixer.md</td></tr><tr><td>sdw-memory</td><td>sdw-memory is the central product-knowledge wrapper: query, record, consolidate,</td><td>2</td><td>area-sdw-memory.md</td></tr><tr><td>sdw-changelog</td><td>sdw-changelog appends delivery records to the project changelog: one prompt, work, and</td><td>1</td><td>area-sdw-changelog.md</td></tr><tr><td>sdw-batch</td><td>sdw-batch coordinates a queue of specifications by delegating each item to sdw-run</td><td>8</td><td>area-sdw-batch.md</td></tr><tr><td>sdw-retro</td><td>sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic</td><td>13</td><td>area-sdw-retro.md</td></tr><tr><td>sdw-project</td><td>sdw-project maintains the optional Product Constitution: a mutable, always-current</td><td>4</td><td>area-sdw-project.md</td></tr><tr><td>sdw-config</td><td>Publish retro.candidateMode, retro.candidateModel, and retro.candidateEffort in both shipped config.schema.json copies exactly as the embedded `DEFAU... | 2 | area-sdw-config.md |</td></tr></tbody>
 </table>
-<h2>Implemented specs</h2>
+<h2 id="implemented-specs">Implemented specs</h2>
 <table>
 <thead><tr><th>Order</th><th>Prefix</th><th>Slug</th><th>Title</th><th>Area</th></tr></thead>
 <tbody><tr><td>1</td><td>00001</td><td>00001-sdw-implement-initial-version</td><td>SDW Implement Orchestrator Skill</td><td>sdw-run</td></tr><tr><td>2</td><td>00002</td><td>00002-sdw-spec-management</td><td>SDW Spec Management Skill</td><td>sdw-spec</td></tr><tr><td>3</td><td>00003</td><td>00003-sdw-router-skill</td><td>SDW Router Autoload Skill</td><td>agent-entrypoints</td></tr><tr><td>4</td><td>00004</td><td>00004-rename-sdw-implement-to-sdw-orch</td><td>Rename sdw-implement to sdw-orch (sdw-orchestrator)</td><td>sdw-run</td></tr><tr><td>5</td><td>00005</td><td>00005-sdw-orch-multi-spec-batch</td><td>SDW Orchestrator Multi-Spec Batch Execution</td><td>sdw-run</td></tr><tr><td>6</td><td>00006</td><td>00006-packaging-installer-updater</td><td>Packaging, Distribution, and Vercel Skills Compatibility</td><td>packaging</td></tr><tr><td>7</td><td>00008</td><td>00008-sdw-rules-skill</td><td>SDW Rules Shared Skill — Simplicity, Scope Enclosure, and Anti-Overengineering</td><td>agent-entrypoints</td></tr><tr><td>8</td><td>00009</td><td>00009-sdw-security-checks</td><td>SDW Security Checks Skill — Configurable Pre-Commit Secrets &amp; Leak Gate</td><td>sdw-security-checks</td></tr><tr><td>9</td><td>00010</td><td>00010-sdw-orch-branch-worktree-strategy</td><td>SDW Orchestrator Branch &amp; Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees</td><td>sdw-run</td></tr><tr><td>10</td><td>00011</td><td>00011-github-actions-integration</td><td>GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution</td><td>scm</td></tr><tr><td>11</td><td>00012</td><td>00012-scm-provider-selection</td><td>SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable</td><td>scm</td></tr><tr><td>12</td><td>00013</td><td>00013-sdw-orch-refinement-and-pre-pr-gates</td><td>SDW Orchestrator Refinement Step &amp; Pre-PR Verification Gates</td><td>sdw-run</td></tr><tr><td>13</td><td>00014</td><td>00014-sdw-orch-step-artifacts-persistence</td><td>SDW Orchestrator Step Artifacts Persistence</td><td>sdw-run</td></tr><tr><td>14</td><td>00015</td><td>00015-sdw-orch-implementation-execution</td><td>SDW Orchestrator Implementation Execution Contract &amp; Evidence Gate</td><td>sdw-run</td></tr><tr><td>15</td><td>00024</td><td>00024-sdw-ship-pr</td><td>SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence</td><td>sdw-ship-pr</td></tr><tr><td>16</td><td>00025</td><td>00025-sdw-code-review-skill</td><td>SDW Code Review Skill — Deep Working Directory Code Review, Actionable Fix Planning, and Orchestrator Delegation</td><td>review-quality</td></tr><tr><td>17</td><td>00026</td><td>00026-ensure-hybrid-mode-compatiblity</td><td>Ensure Hybrid Mode Compatibility — Global and Local Skills Resolution</td><td>packaging</td></tr><tr><td>18</td><td>00027</td><td>00027-llm-judge-conformance-scoring</td><td>LLM-Judge Conformance Scoring</td><td>general</td></tr><tr><td>19</td><td>00028</td><td>00028-sdw-orch-sequential-subagent-implementation</td><td>SDW Orchestrator Sequential Subagent Implementation Dispatch</td><td>sdw-run</td></tr><tr><td>20</td><td>00029</td><td>00029-sdw-orch-sandboxed-execution</td><td>SDW Orchestrator Sandboxed Execution and Plan-Only Dry Run</td><td>sdw-run</td></tr><tr><td>21</td><td>00032</td><td>00032-sdw-fixer-skill</td><td>SDW Fixer Skill — Shared Findings Intake, Context-Aware Remediation, and Result Reporting</td><td>sdw-fixer</td></tr><tr><td>22</td><td>00034</td><td>00034-sdw-memory-skill</td><td>SDW Memory Skill — Central Knowledge Wrapper with Pluggable Store Backends</td><td>sdw-memory</td></tr><tr><td>23</td><td>00036</td><td>00036-sdw-changelog-delivery-records</td><td>SDW Changelog Delivery Records</td><td>sdw-changelog</td></tr><tr><td>24</td><td>00037</td><td>00037-sdw-run-retrospective-candidates</td><td>SDW Run Retrospective Candidates</td><td>sdw-run</td></tr><tr><td>25</td><td>00038</td><td>00038-sdw-spec-drift-repair</td><td>SDW Spec Drift Repair</td><td>sdw-spec</td></tr><tr><td>26</td><td>00039</td><td>00039-sdw-batch-skill</td><td>SDW Batch Skill — Multi-Spec Queue Delegating to Single sdw-orch Runs</td><td>sdw-batch</td></tr><tr><td>27</td><td>00040</td><td>00040-sdw-branching-strategy</td><td>SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync</td><td>general</td></tr><tr><td>28</td><td>00041</td><td>00041-us-20-versioned-spec-files-for-creation</td><td>Versioned spec files for creation, editing, and drift repair</td><td>general</td></tr><tr><td>29</td><td>00042</td><td>00042-us-18-reduce-repeated-full-test-suite-r</td><td>Reduce repeated full test suite runs during task implementation</td><td>general</td></tr><tr><td>30</td><td>00044</td><td>00044-us-16-add-gitattributes-and-per-task-sa</td><td>Add .gitattributes and per-task save in sdw-orch DAG</td><td>sdw-run</td></tr><tr><td>31</td><td>00045</td><td>00045-sdw-retro-auto-run</td><td>Automatic Retrospective After Delivery and Operational-Slip Detection</td><td>sdw-retro</td></tr><tr><td>32</td><td>00046</td><td>00046-sdw-batch-retro-followup</td><td>Unattended Batch Retro Follow-Up — Queued Specs From Retrospective Candidates</td><td>sdw-batch</td></tr><tr><td>33</td><td>00047</td><td>00047-sdw-retro-session-discovery</td><td>Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives</td><td>sdw-retro</td></tr><tr><td>34</td><td>00048</td><td>00048-sdw-retro-signal-precision</td><td>Transcript Signal Precision — Command Shape and Repeated Invocation Matching</td><td>sdw-retro</td></tr><tr><td>35</td><td>00049</td><td>00049-sdw-retro-agnostic-discovery</td><td>Agent-Agnostic Transcript Discovery — Environment Facts and Bounded Search</td><td>sdw-retro</td></tr><tr><td>36</td><td>00050</td><td>00050-sdw-ship-pr-native-pre-pr-enforcement-ga</td><td>sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations</td><td>sdw-ship-pr</td></tr><tr><td>37</td><td>00051</td><td>00051-issue-linkage-imported-scm-issues-close-</td><td>issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id</td><td>scm</td></tr><tr><td>38</td><td>00059</td><td>00059-sdw-ship-pr-review-thread-fidelity</td><td>SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer Input</td><td>sdw-ship-pr</td></tr><tr><td>39</td><td>00063</td><td>00063-orchestrator-checkpoint-commits-must-ver</td><td>Orchestrator checkpoint commits must verify the run branch</td><td>general</td></tr><tr><td>40</td><td>00069</td><td>00069-dag-planning-must-not-invent-target-files</td><td>DAG planning must not invent target files</td><td>general</td></tr><tr><td>41</td><td>00070</td><td>00070-rename-sdw-orch-to-sdw-run</td><td>Rename the sdw-orch skill to sdw-run</td><td>sdw-run</td></tr><tr><td>42</td><td>00071</td><td>00071-us-81-sdw-run-sync-spec-state-in-the-de</td><td>sdw-run: sync spec state in the delivery commit, then ship/converge/merge autonomously on success</td><td>sdw-run</td></tr><tr><td>43</td><td>00072</td><td>00072-specification-priority-ordering-validate</td><td>Specification priority ordering: validated priority frontmatter, registry column, and deterministic list ordering</td><td>general</td></tr><tr><td>44</td><td>00073</td><td>00073-test-implementation-agent-segregation</td><td>Test and Implementation Agent Segregation in Orchestrator Dispatch</td><td>general</td></tr><tr><td>45</td><td>00074</td><td>00074-enable-testing-features-config-flag</td><td>Configurable Testing Features Toggle to Enable or Disable Test Generation, Execution, and Subagent Segregation</td><td>general</td></tr><tr><td>46</td><td>00075</td><td>00075-fresh-context-subagent-judge</td><td>Fresh-Context Subagent Judge for Qualitative Conformance and Code Quality Evaluation</td><td>general</td></tr><tr><td>47</td><td>00076</td><td>00076-fresh-context-subagent-code-review-fix-loop</td><td>Fresh-Context Subagent Code Review and Local Autonomous Fix Loop</td><td>general</td></tr><tr><td>48</td><td>00077</td><td>00077-sdw-spec-bugfix-type-and-router-intent</td><td>Bugfix Specification Type and Router Intent Support</td><td>sdw-spec</td></tr><tr><td>49</td><td>00078</td><td>00078-sdw-harness-adapters-and-agent-agnostic-dispatch</td><td>SDW Harness Adapters and Agent-Agnostic Subagent Dispatch</td><td>general</td></tr><tr><td>50</td><td>00079</td><td>00079-sdw-retro-autonomous-candidate-generation-and-pipeline-learning</td><td>SDW Retro Autonomous Candidate Generation and Pipeline Execution Learning</td><td>sdw-retro</td></tr><tr><td>51</td><td>00080</td><td>00080-us-97-always-carry-the-scm-closing-refe</td><td>Always carry the SCM closing reference for specs imported from a provider (incl. cross-repo items)</td><td>scm</td></tr><tr><td>52</td><td>00081</td><td>00081-us-99-sdw-run-reviewer-prompt-does-not</td><td>sdw-run: reviewer prompt does not enumerate allowed finding severities; review submit rejects nitpick</td><td>sdw-run</td></tr><tr><td>53</td><td>00082</td><td>00082-us-100-sdw-spec-index-specs-md-round-tr</td><td>sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes)</td><td>sdw-spec</td></tr><tr><td>54</td><td>00083</td><td>00083-us-101-sdw-run-task-prompt-evidence-sch</td><td>sdw-run: task prompt Evidence Schema omits required tests[] entry shape (name/status), causing first-pass task finish rejections</td><td>sdw-run</td></tr><tr><td>55</td><td>00084</td><td>00084-us-102-sdw-run-dag-target-files-omit-sp</td><td>sdw-run: DAG target files omit spec-named production files and documentation files required by doc ACs</td><td>sdw-run</td></tr><tr><td>56</td><td>00085</td><td>00085-us-105-feat-llm-model-configuration-per</td><td>feat: llm model configuration per agent role (llmConfig)</td><td>general</td></tr><tr><td>57</td><td>00086</td><td>00086-skill-evals</td><td>Skill Evals — Per-Skill Evaluation Cases and Validation Gate</td><td>general</td></tr><tr><td>58</td><td>00087</td><td>00087-repair-skill-eval-gate</td><td>Repair Skill-Eval Gate and Eval Content Defects</td><td>general</td></tr><tr><td>59</td><td>00088</td><td>00088-llm-model-canonical-validation</td><td>LLM Model Canonical-Name Validation</td><td>general</td></tr><tr><td>60</td><td>00089</td><td>00089-us-114-feat-product-constitution-option</td><td>feat: product constitution — optional auto-maintained current-state document (sdw-project skill)</td><td>sdw-project</td></tr><tr><td>61</td><td>00090</td><td>00090-fix-sdw-project-constitution-coarse-feat</td><td>fix: sdw-project constitution coarse feature areas and agent-synthesized current state</td><td>sdw-project</td></tr><tr><td>62</td><td>00091</td><td>00091-feat-add-dsh-deepseek-harness-as-an-auto</td><td>feat: add dsh harness adapter and refresh official CLI dispatch parameters</td><td>general</td></tr><tr><td>63</td><td>00092</td><td>00092-sdw-static-site-github-pages</td><td>SDW static presentation site (GitHub Pages) mirroring workflow-skills</td><td>scm</td></tr><tr><td>64</td><td>00093</td><td>00093-sdw-run-sandbox-promote</td><td>SDW Run Sandbox Promote: Apply a Successful Sandboxed Run to the Real Workspace</td><td>sdw-run</td></tr><tr><td>65</td><td>00094</td><td>00094-fix-sdw-run-dispatch-envelopes-hide-reso</td><td>fix: sdw-run dispatch envelopes hide resolved llmConfig model/effort and sandbox follow-up commands omit --root</td><td>sdw-run</td></tr><tr><td>66</td><td>00095</td><td>00095-fix-sdw-batch-to-await-pull-request-conv</td><td>fix: sdw-batch shall await pull-request convergence and merge before starting the next queued spec</td><td>sdw-batch</td></tr><tr><td>67</td><td>00096</td><td>00096-us-106-fix-ship-convergence-fails-on-ol</td><td>fix: ship convergence fails on older gh without pr checks --json support</td><td>general</td></tr><tr><td>68</td><td>00097</td><td>00097-us-47-00030-sdw-complexity-gated-dag-pl</td><td>[00030] SDW Complexity-Gated DAG Planning with Split Advisory and Parallelizable Flag</td><td>general</td></tr><tr><td>69</td><td>00098</td><td>00098-us-48-brainstorm-multi-agent-parallel-f</td><td>Brainstorm: multi-agent parallel features via sandboxes plus a coordinator merge to develop</td><td>general</td></tr><tr><td>70</td><td>00099</td><td>00099-us-129-sdw-ship-pr-convergence-declares</td><td>sdw-ship-pr convergence declares success before CI checks finish</td><td>sdw-ship-pr</td></tr><tr><td>71</td><td>00100</td><td>00100-us-130-sdw-run-step-8-cannot-forward-ac</td><td>sdw-run Step 8 cannot forward --ack-prepare (prePrDiscovery=block uncompletable via sdw-run)</td><td>sdw-run</td></tr><tr><td>72</td><td>00101</td><td>00101-us-131-run-state-status-stays-failed-af</td><td>Run state status stays failed after successful direct ship and merge</td><td>general</td></tr><tr><td>73</td><td>00102</td><td>00102-us-132-review-fix-fence-rejects-regress</td><td>Review-fix fence rejects regression test files omitted from fixer envelope</td><td>general</td></tr><tr><td>74</td><td>00103</td><td>00103-us-133-fixer-brief-omits-verification-p</td><td>Fixer brief omits verification.passed evidence schema required by fix-finish</td><td>general</td></tr><tr><td>75</td><td>00104</td><td>00104-us-134-constitution-area-inference-misa</td><td>Constitution area inference misassigns specs by incidental title keywords</td><td>general</td></tr><tr><td>76</td><td>00105</td><td>00105-us-141-improve-spec-brief-quality-so-im</td><td>Improve spec/brief quality so implementation passes review in 1-2 rounds: invariant-rich specs, implementer sweep, adversarial tests, fixer re-audit</td><td>general</td></tr><tr><td>77</td><td>00106</td><td>00106-us-142-raise-default-conformance-gate-s</td><td>Raise default conformance gate scoreMin from 8 to 9 (config schema/defaults, code fallbacks, README, website, docs)</td><td>general</td></tr><tr><td>78</td><td>00107</td><td>00107-us-145-retro-retro-001-sdw-batch-resume</td><td>Retro RETRO-001: sdw-batch resume must reconcile paused run before already-implemented registry skip</td><td>sdw-batch</td></tr><tr><td>79</td><td>00108</td><td>00108-us-146-retro-retro-002-sdw-ship-pr-merg</td><td>Retro RETRO-002: sdw-ship-pr merge must wait for required checks to settle (auto-merge semantics)</td><td>sdw-ship-pr</td></tr><tr><td>80</td><td>00109</td><td>00109-us-147-retro-retro-003-close-verified-d</td><td>Retro RETRO-003: close verified-delivered tracker issues on integration-branch merge</td><td>sdw-retro</td></tr><tr><td>81</td><td>00110</td><td>00110-us-148-retro-retro-004-host-agents-md-a</td><td>Retro RETRO-004: host AGENTS.md add website/docs sync and island regeneration rule (host-only, no product skill change)</td><td>sdw-retro</td></tr><tr><td>82</td><td>00111</td><td>00111-us-149-retro-retro-005-document-review</td><td>Retro RETRO-005: document review-loop exhaustion recovery (--review-max-iterations resume) in run/batch protocols</td><td>sdw-retro</td></tr><tr><td>83</td><td>00112</td><td>00112-us-151-after-promoting-a-sandboxed-run</td><td>After promoting a sandboxed run, ask developer whether to remove the promoted sandbox files</td><td>general</td></tr><tr><td>84</td><td>00113</td><td>00113-us-153-sdw-batch-guarantee-next-run-rel</td><td>sdw-batch: guarantee next run reloads harness changed by previous spec (harness-change notice + reload record)</td><td>sdw-batch</td></tr><tr><td>85</td><td>00114</td><td>00114-us-154-website-dedicated-page-rendering</td><td>Website: dedicated page rendering the current constitution, linked from the main page</td><td>general</td></tr><tr><td>86</td><td>00116</td><td>00116-us-157-fault-injection-gate-prove-tests</td><td>Fault injection gate: prove tests can fail for the right reason (lean successor to archived spec 00018)</td><td>general</td></tr><tr><td>87</td><td>00117</td><td>00117-us-160-config-option-autocleanupfeature</td><td>Config option autoCleanUpFeatureBranchesAfterMergedPR: delete feature branches after merged PR + sync, never protected branches</td><td>general</td></tr><tr><td>88</td><td>00118</td><td>00118-us-162-review-loop-proactive-same-class</td><td>Review loop: proactive same-class sweep in fixer prompts + defect-class hint in reviewer prompts (prompt/protocol only)</td><td>general</td></tr><tr><td>89</td><td>00119</td><td>00119-us-170-retro-retro-101-formalize-split</td><td>Retro RETRO-101: formalize split-judge completion for truncated Step 5 diffs</td><td>sdw-retro</td></tr><tr><td>90</td><td>00120</td><td>00120-us-171-retro-retro-102-sdw-run-resume-m</td><td>Retro RETRO-102: sdw-run resume must re-drive ship convergence/merge for review_pending runs</td><td>sdw-run</td></tr><tr><td>91</td><td>00121</td><td>00121-us-172-retro-retro-103-update-pr-descri</td><td>Retro RETRO-103: update PR descriptions via REST pulls endpoint (GraphQL Projects deprecation)</td><td>sdw-retro</td></tr><tr><td>92</td><td>00122</td><td>00122-us-173-retro-retro-104-pin-worker-envir</td><td>Retro RETRO-104: pin worker environment determinism (Node 22, clean NODE_TEST_CONTEXT, memo PATH) in dispatch prompts</td><td>sdw-retro</td></tr><tr><td>93</td><td>00123</td><td>00123-us-174-retro-retro-105-allow-no-change</td><td>Retro RETRO-105: allow no-change task completion in task finish for already-satisfied tasks</td><td>sdw-retro</td></tr><tr><td>94</td><td>00124</td><td>00124-us-179-llmconfig-xhigh-max-default-effort</td><td>Add xhigh, max, and default effort options to llmConfig</td><td>general</td></tr><tr><td>95</td><td>00125</td><td>00125-us-182-ship-pr-resolution-llm-model-attribution</td><td>sdw-ship-pr resolution comments show &#39;LLM model: sdw-ship-pr&#39; instead of acting agent canonical model</td><td>sdw-ship-pr</td></tr><tr><td>96</td><td>00126</td><td>00126-us-185-task-prompt-spec-prefix-id</td><td>Prefix generated task prompt ids with the spec number (e.g. 00124-task-1-impl)</td><td>general</td></tr><tr><td>97</td><td>00127</td><td>00127-us-188-analysis-sdw-run-token-load-per</td><td>Analysis: sdw-run token load per dispatch and safe line-count reduction (v0.11.0 baseline)</td><td>sdw-run</td></tr><tr><td>98</td><td>00128</td><td>00128-sdw-ship-pr-native-check-watch-never-ass</td><td>sdw-ship-pr native check watch never associates Actions runs on gh without pr checks --json and can block unbounded on a queued run</td><td>sdw-ship-pr</td></tr><tr><td>99</td><td>00129</td><td>00129-us-193-sdw-retro-session-transcript-fin</td><td>sdw-retro: session transcript finder misses the current OpenCode session (roots exclude the opencode data directory)</td><td>sdw-retro</td></tr><tr><td>100</td><td>00130</td><td>00130-us-195-sdw-run-prompt-hash-pins-embed-c</td><td>sdw-run prompt hash pins embed checkout-absolute paths and fail on other machines</td><td>sdw-run</td></tr><tr><td>101</td><td>00131</td><td>00131-us-194-sdw-spec-import-synthesized-acce</td><td>sdw-spec import: synthesized acceptance criteria are malformed EARS from checklist text</td><td>sdw-spec</td></tr><tr><td>102</td><td>00132</td><td>00132-us-197-sdw-ship-pr-convergence-waits-lo</td><td>sdw-ship-pr: convergence waits log no progress, so healthy native-watch and poll waits look like hangs</td><td>sdw-ship-pr</td></tr><tr><td>103</td><td>00133</td><td>00133-us-201-harness-auto-detection-add-agy-d</td><td>Harness auto-detection: add agy, dsh, muse, grok/Cursor SDK and refresh the adapter matrix</td><td>general</td></tr><tr><td>104</td><td>00134</td><td>00134-us-200-feat-reconstructable-constitutio</td><td>feat: reconstructable constitution — detailed current-state bundle + experimental reverse-specs generated only from constitution</td><td>general</td></tr><tr><td>105</td><td>00135</td><td>00135-us-200-reverse-specs-from-constitution-only</td><td>feat: experimental reverse-specs generated only from constitution</td><td>general</td></tr><tr><td>106</td><td>00136</td><td>00136-us-206-feat-sdw-memory-sdw-rules-query</td><td>feat(sdw-memory, sdw-rules): query constitution and execution history to enrich spec authoring and task/fix loops</td><td>sdw-memory</td></tr><tr><td>107</td><td>00137</td><td>00137-us-207-fix-pr-check-wait-job-must-termi</td><td>fix: PR-check wait job must terminate on empty/malformed check rollup, not loop unbounded</td><td>general</td></tr><tr><td>108</td><td>00138</td><td>00138-us-208-fix-fail-fast-when-test-and-sdw</td><td>fix: fail fast when test and sdw-run gates run under non-pinned Node (22.x required)</td><td>sdw-run</td></tr><tr><td>109</td><td>00139</td><td>00139-us-209-fix-sdw-spec-import-stop-duplica</td><td>fix(sdw-spec import): stop duplicating body AC section and fix closed-lexicon noun classification</td><td>sdw-spec</td></tr><tr><td>110</td><td>00140</td><td>00140-v01-us-210-chore-verify-and-remove-stale-me</td><td>chore: verify and remove stale memo traps already fixed (batch, DAG, spec-index, gh, delivery)</td><td>general</td></tr><tr><td>111</td><td>00141</td><td>00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory</td><td>feat(sdw-spec, sdw-run, sdw-memory): every spec ends with memory reconciliation; forget traps fixed by the spec</td><td>sdw-spec</td></tr><tr><td>112</td><td>00142</td><td>00142-feat-sdw-run-turbo-short-path-skips-dag-</td><td>feat(sdw-run): --turbo short path skips DAG, judge, and local code review; PR fix/converge loop retained; sdw-batch turboBatch auto/on/off</td><td>sdw-run</td></tr><tr><td>113</td><td>00143</td><td>00143-us-217-fix-sdw-batch-sdw-run-re-delegat</td><td>fix(sdw-batch, sdw-run): re-delegating a failed turbo run re-enters full DAG/judge path while mode stays locked turbo</td><td>sdw-batch</td></tr><tr><td>114</td><td>00146</td><td>00146-v01-us-220-feat-sdw-batch-status-auto-shows</td><td>feat(sdw-batch): status auto-shows a queue table with batch state (or clear no-batch/paused messaging)</td><td>sdw-batch</td></tr><tr><td>115</td><td>00148</td><td>00148-v01-us-223-feat-sdw-project-init-llm-guided</td><td>feat(sdw-project): init - LLM-guided new-project skeleton (config, skills, AGENTS.md, .sdw, constitution on, PROJECT.PRD draft, first specs)</td><td>sdw-project</td></tr><tr><td>116</td><td>00149</td><td>00149-us-225-feat-sdw-spec-sdw-run-sdw-projec</td><td>feat(sdw-spec, sdw-run, sdw-project): two-area spec, human prose on top and executor-grade agent instructions below, with enhanced constitution detailing</td><td>sdw-spec</td></tr><tr><td>117</td><td>00152</td><td>00152-affected-file-test-selection-foundation-</td><td>affected-file test selection foundation: config, selector module, and during-run gates (split 00151-a of issue 235)</td><td>general</td></tr><tr><td>118</td><td>00153</td><td>00153-affected-file-test-selection-completion-</td><td>affected-file test selection completion worker prompts full-tests flag and docs (split 00151-b of issue 235)</td><td>general</td></tr><tr><td>119</td><td>00155</td><td>00155-harness-autoload-refusals-doctor-warning</td><td>harness autoload refusals doctor warning snippet single-source and install docs (split 00145-b of issue 215)</td><td>general</td></tr><tr><td>120</td><td>00156</td><td>00156-sdw-config-init-optional-autoload-hint-p</td><td>sdw-config init hint and autoload-plan ranked placement with already-configured detection (split 00154-a of issue 215)</td><td>sdw-config</td></tr><tr><td>121</td><td>00157</td><td>00157-autoload-apply-insertion-idempotence-and</td><td>autoload apply insertion idempotence and already-configured guard (split 00154-b of issue 215)</td><td>general</td></tr><tr><td>122</td><td>00158</td><td>00158-us-228-docs-reposition-readme-website-a</td><td>docs: reposition README/website around SDD + TDD with professional guardrails; drop workflow-skills remake framing</td><td>general</td></tr><tr><td>123</td><td>00161</td><td>00161-us-234-feat-sdw-run-parallel-dag-dispat</td><td>feat(sdw-run): parallel DAG dispatch of independent tasks behind enableParallelDAG (default false)</td><td>sdw-run</td></tr><tr><td>124</td><td>00162</td><td>00162-us-237-feat-config-sdw-run-configurable</td><td>feat(config,sdw-run): configurable DAG decomposition thresholds (dag.maxUnits, dag.maxAcsPerUnit, dag.maxFilesPerUnit)</td><td>sdw-run</td></tr><tr><td>125</td><td>00163</td><td>00163-us-241-feat-sdw-batch-queue-table-shows</td><td>feat(sdw-batch): queue table shows start/end/elapsed timing per item and whole queue</td><td>sdw-batch</td></tr><tr><td>126</td><td>00164</td><td>00164-us-242-fix-sdw-run-test-selection-dynam</td><td>fix(sdw-run): test_selection dynamic-specifier check false-positives on string-embedded require(), forcing full suite for test-only changes</td><td>sdw-run</td></tr><tr><td>127</td><td>00165</td><td>00165-us-243-fix-sdw-config-publish-retro-can</td><td>fix(sdw-config): publish retro.candidateMode/Model/Effort in both config.schema.json copies to match DEFAULT_SCHEMA and sdw-retro consumer</td><td>sdw-config</td></tr><tr><td>128</td><td>00166</td><td>00166-us-246-spec-template-full-title-on-top</td><td>Spec template: full title on top, human prose, and one Implementation Plan area; remove legacy format compatibility and make the constitution format-independent</td><td>general</td></tr><tr><td>129</td><td>00167</td><td>00167-us-247-fix-sdw-run-sdw-rules-gate-revie</td><td>fix(sdw-run,sdw-rules): gate review-fix commits on verification; doctor must scan product-skill purity</td><td>sdw-run</td></tr><tr><td>130</td><td>00168</td><td>00168-us-251-feat-sdw-run-pre-flight-stalenes</td><td>feat(sdw-run): pre-flight staleness gate (block normal runs on registry-completed; Step 2 already-satisfied advisory)</td><td>sdw-run</td></tr><tr><td>131</td><td>00169</td><td>00169-us-254-fix-sdw-run-dag-task-fences-can</td><td>fix(sdw-run): DAG task fences can exclude spec-required files, caught only at Step 4 gate (config template sync)</td><td>sdw-run</td></tr><tr><td>132</td><td>00170</td><td>00170-turbo-guardrail-resolution-split-00159-a</td><td>configurable turbo guardrail limits: resolution, validation, and enforcement (split 00159-a of issue 232)</td><td>general</td></tr><tr><td>133</td><td>00171</td><td>00171-turbo-guardrail-snapshot-docs-split-00159-b</td><td>configurable turbo guardrail limits: manifest snapshot, run-state recording, docs and tests (split 00159-b of issue 232)</td><td>general</td></tr><tr><td>134</td><td>00172</td><td>00172-scm-issue-create-two-layer-active-routing-split-00160-a</td><td>SCM issue create, two-layer issue bodies, and active-run routing (split 00160-a of issue 233)</td><td>scm</td></tr><tr><td>135</td><td>00173</td><td>00173-scm-routing-fallback-tests-docs-split-00160-b</td><td>SCM routing fallback tests and documentation sync (split 00160-b of issue 233)</td><td>scm</td></tr><tr><td>136</td><td>00174</td><td>00174-us-263-feat-sdw-run-give-every-dispatch</td><td>feat(sdw-run): give every dispatched agent role a capability brief in its prompt</td><td>sdw-run</td></tr><tr><td>137</td><td>00175</td><td>00175-us-265-feat-sdw-ship-pr-include-a-spec</td><td>feat(sdw-ship-pr): include a spec delivery summary in generated PR bodies</td><td>sdw-ship-pr</td></tr><tr><td>138</td><td>00176</td><td>00176-us-266-perf-sdw-run-sdw-batch-map-order</td><td>perf(sdw-run,sdw-batch): map ordered-step deliverables into DAG tasks and stop non-target paths from inflating the turbo file count</td><td>sdw-run</td></tr><tr><td>139</td><td>00177</td><td>00177-us-272-perf-sdw-run-slim-judge-review-loop</td><td>perf(sdw-run): slim Step 5 judge (capped diff, no judge-internal full-suite rerun) and early-stop Step 7 review after clean round 1</td><td>sdw-run</td></tr><tr><td>140</td><td>00178</td><td>00178-us-273-perf-sdw-run-ship-pr-dedupe-test-gates</td><td>perf(sdw-run,sdw-ship-pr): dedupe Step 4 and Step 8 test gates via tree-hash gate record</td><td>sdw-run</td></tr><tr><td>141</td><td>00179</td><td>00179-us-279-fix-sdw-ship-pr-stop-truncating</td><td>fix(sdw-ship-pr): stop truncating the PR delivery summary and regenerate the PR body on reuse/push</td><td>sdw-ship-pr</td></tr><tr><td>142</td><td>00180</td><td>00180-us-280-fix-sdw-ship-pr-observe-existing</td><td>fix(sdw-ship-pr): observe existing PR state before pre-PR gates so resume after merge exits cleanly</td><td>sdw-ship-pr</td></tr><tr><td>143</td><td>00181</td><td>00181-us-281-fix-sdw-spec-emit-the-invariants</td><td>fix(sdw-spec): emit the Invariants &amp; Edge Cases scaffold exactly once on import</td><td>sdw-spec</td></tr><tr><td>144</td><td>00182</td><td>00182-us-282-fix-sdw-run-ordered-step-tasks-w</td><td>fix(sdw-run): ordered-step tasks with no ACs can finish evidence validation</td><td>sdw-run</td></tr><tr><td>145</td><td>00183</td><td>00183-us-287-fix-sdw-run-turbo-runs-persist-r</td><td>fix(sdw-run): turbo runs persist required regression tests instead of discarding them</td><td>sdw-run</td></tr><tr><td>146</td><td>00184</td><td>00184-us-288-fix-sdw-run-sdw-config-detect-ll</td><td>fix(sdw-run,sdw-config): resolve llmConfig at each dispatch so mid-session model changes apply to the next dispatch</td><td>sdw-run</td></tr><tr><td>147</td><td>00185</td><td>00185-us-289-fix-sdw-spec-issue-create-derive</td><td>fix(sdw-spec): issue create derives the remote title from the body H1</td><td>sdw-spec</td></tr><tr><td>148</td><td>00186</td><td>00186-us-293-fix-sdw-run-turbo-target-file-re</td><td>fix(sdw-run): turbo target-file resolution counts Exact-files declarations so the task write set covers the specification files</td><td>sdw-run</td></tr><tr><td>149</td><td>00187</td><td>00187-us-294-fix-sdw-run-harness-detection-pr</td><td>fix(sdw-run): harness detection prefers the running session over installed-harness markers so subagents inherit the session harness</td><td>sdw-run</td></tr><tr><td>150</td><td>00188</td><td>00188-us-299-fix-sdw-project-reverse-specs-ge</td><td>fix(sdw-project): reverse-specs generation fails authoring validation on prohibition-bearing areas</td><td>sdw-project</td></tr><tr><td>151</td><td>00189</td><td>00189-us-300-fix-sdw-run-task-prompt-evidence</td><td>fix(sdw-run): task prompt evidence schema omits exactFileWaivers and other task-finish fields workers need</td><td>sdw-run</td></tr><tr><td>152</td><td>00190</td><td>00190-us-301-fix-sdw-run-generated-task-promp</td><td>fix(sdw-run): generated task prompts contradict subagent finish ownership (Finish Command tells worker to run task finish, host owns submission)</td><td>sdw-run</td></tr><tr><td>153</td><td>00191</td><td>00191-us-307-fix-sdw-run-command-mode-prompt</td><td>fix(sdw-run): command-mode prompt template rewrite can silently no-op when template wording changes</td><td>sdw-run</td></tr><tr><td>154</td><td>00192</td><td>00192-us-308-fix-sdw-run-stale-prompt-contrac</td><td>fix(sdw-run): stale prompt-contract assertions outside task fence surface only after worker runs full suite</td><td>sdw-run</td></tr><tr><td>155</td><td>00193</td><td>00193-us-312-fix-sdw-ship-pr-already-merged-o</td><td>fix(sdw-ship-pr): already-merged observation shadows an open PR on reused head branches</td><td>sdw-ship-pr</td></tr><tr><td>156</td><td>00195</td><td>00195-fix-sdw-spec-generator-generated-specs-m</td><td>fix(sdw-spec generator): generated specs must be right at generation, not fail validation later</td><td>sdw-spec</td></tr><tr><td>157</td><td>00194</td><td>00194-us-315-sdw-run-dag-planner-task-write-s</td><td>sdw-run dag_planner: task write-sets omit files the implementation actually needs</td><td>sdw-run</td></tr><tr><td>158</td><td>00144</td><td>00144-v01-us-214-docs-website-youtube-tutorial-sc</td><td>docs(website): SDW text tutorial guide covering all features and workflows (video-ready)</td><td>general</td></tr><tr><td>159</td><td>00196</td><td>00196-fix-sdw-run-enforce-spec-declared-test-o</td><td>fix(sdw-run): enforce spec-declared test obligations and exact-files list parsing</td><td>sdw-run</td></tr><tr><td>160</td><td>00197</td><td>00197-us-317-feat-sdw-ship-pr-surface-live-pr</td><td>feat(sdw-ship-pr): surface live progress while the code-review subagent runs (verbosity + pollable output)</td><td>sdw-ship-pr</td></tr></tbody>
 </table>
-<h2>Delivered features</h2>
+<h2 id="delivered-features">Delivered features</h2>
 <table>
 <thead><tr><th>Slug</th><th>Prefix</th><th>Feature</th></tr></thead>
 <tbody><tr><td>00001-sdw-implement-initial-version</td><td>00001</td><td>SDW Implement Orchestrator Skill</td></tr><tr><td>00002-sdw-spec-management</td><td>00002</td><td>SDW Spec Management Skill</td></tr><tr><td>00003-sdw-router-skill</td><td>00003</td><td>SDW Router Autoload Skill</td></tr><tr><td>00004-rename-sdw-implement-to-sdw-orch</td><td>00004</td><td>Rename sdw-implement to sdw-orch (sdw-orchestrator)</td></tr><tr><td>00005-sdw-orch-multi-spec-batch</td><td>00005</td><td>SDW Orchestrator Multi-Spec Batch Execution</td></tr><tr><td>00006-packaging-installer-updater</td><td>00006</td><td>Packaging, Distribution, and Vercel Skills Compatibility</td></tr><tr><td>00008-sdw-rules-skill</td><td>00008</td><td>SDW Rules Shared Skill — Simplicity, Scope Enclosure, and Anti-Overengineering</td></tr><tr><td>00009-sdw-security-checks</td><td>00009</td><td>SDW Security Checks Skill — Configurable Pre-Commit Secrets &amp; Leak Gate</td></tr><tr><td>00010-sdw-orch-branch-worktree-strategy</td><td>00010</td><td>SDW Orchestrator Branch &amp; Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees</td></tr><tr><td>00011-github-actions-integration</td><td>00011</td><td>GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution</td></tr><tr><td>00012-scm-provider-selection</td><td>00012</td><td>SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable</td></tr><tr><td>00013-sdw-orch-refinement-and-pre-pr-gates</td><td>00013</td><td>SDW Orchestrator Refinement Step &amp; Pre-PR Verification Gates</td></tr><tr><td>00014-sdw-orch-step-artifacts-persistence</td><td>00014</td><td>SDW Orchestrator Step Artifacts Persistence</td></tr><tr><td>00015-sdw-orch-implementation-execution</td><td>00015</td><td>SDW Orchestrator Implementation Execution Contract &amp; Evidence Gate</td></tr><tr><td>00024-sdw-ship-pr</td><td>00024</td><td>SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence</td></tr><tr><td>00025-sdw-code-review-skill</td><td>00025</td><td>SDW Code Review Skill — Deep Working Directory Code Review, Actionable Fix Planning, and Orchestrator Delegation</td></tr><tr><td>00026-ensure-hybrid-mode-compatiblity</td><td>00026</td><td>Ensure Hybrid Mode Compatibility — Global and Local Skills Resolution</td></tr><tr><td>00027-llm-judge-conformance-scoring</td><td>00027</td><td>LLM-Judge Conformance Scoring</td></tr><tr><td>00028-sdw-orch-sequential-subagent-implementation</td><td>00028</td><td>SDW Orchestrator Sequential Subagent Implementation Dispatch</td></tr><tr><td>00029-sdw-orch-sandboxed-execution</td><td>00029</td><td>SDW Orchestrator Sandboxed Execution and Plan-Only Dry Run</td></tr><tr><td>00032-sdw-fixer-skill</td><td>00032</td><td>SDW Fixer Skill — Shared Findings Intake, Context-Aware Remediation, and Result Reporting</td></tr><tr><td>00034-sdw-memory-skill</td><td>00034</td><td>SDW Memory Skill — Central Knowledge Wrapper with Pluggable Store Backends</td></tr><tr><td>00036-sdw-changelog-delivery-records</td><td>00036</td><td>SDW Changelog Delivery Records</td></tr><tr><td>00037-sdw-run-retrospective-candidates</td><td>00037</td><td>SDW Run Retrospective Candidates</td></tr><tr><td>00038-sdw-spec-drift-repair</td><td>00038</td><td>SDW Spec Drift Repair</td></tr><tr><td>00039-sdw-batch-skill</td><td>00039</td><td>SDW Batch Skill — Multi-Spec Queue Delegating to Single sdw-orch Runs</td></tr><tr><td>00040-sdw-branching-strategy</td><td>00040</td><td>SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync</td></tr><tr><td>00041-us-20-versioned-spec-files-for-creation</td><td>00041</td><td>Versioned spec files for creation, editing, and drift repair</td></tr><tr><td>00042-us-18-reduce-repeated-full-test-suite-r</td><td>00042</td><td>Reduce repeated full test suite runs during task implementation</td></tr><tr><td>00044-us-16-add-gitattributes-and-per-task-sa</td><td>00044</td><td>Add .gitattributes and per-task save in sdw-orch DAG</td></tr><tr><td>00045-sdw-retro-auto-run</td><td>00045</td><td>Automatic Retrospective After Delivery and Operational-Slip Detection</td></tr><tr><td>00046-sdw-batch-retro-followup</td><td>00046</td><td>Unattended Batch Retro Follow-Up — Queued Specs From Retrospective Candidates</td></tr><tr><td>00047-sdw-retro-session-discovery</td><td>00047</td><td>Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives</td></tr><tr><td>00048-sdw-retro-signal-precision</td><td>00048</td><td>Transcript Signal Precision — Command Shape and Repeated Invocation Matching</td></tr><tr><td>00049-sdw-retro-agnostic-discovery</td><td>00049</td><td>Agent-Agnostic Transcript Discovery — Environment Facts and Bounded Search</td></tr><tr><td>00050-sdw-ship-pr-native-pre-pr-enforcement-ga</td><td>00050</td><td>sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations</td></tr><tr><td>00051-issue-linkage-imported-scm-issues-close-</td><td>00051</td><td>issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id</td></tr><tr><td>00059-sdw-ship-pr-review-thread-fidelity</td><td>00059</td><td>SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer Input</td></tr><tr><td>00063-orchestrator-checkpoint-commits-must-ver</td><td>00063</td><td>Orchestrator checkpoint commits must verify the run branch</td></tr><tr><td>00069-dag-planning-must-not-invent-target-files</td><td>00069</td><td>DAG planning must not invent target files</td></tr><tr><td>00070-rename-sdw-orch-to-sdw-run</td><td>00070</td><td>Rename the sdw-orch skill to sdw-run</td></tr><tr><td>00071-us-81-sdw-run-sync-spec-state-in-the-de</td><td>00071</td><td>sdw-run: sync spec state in the delivery commit, then ship/converge/merge autonomously on success</td></tr><tr><td>00072-specification-priority-ordering-validate</td><td>00072</td><td>Specification priority ordering: validated priority frontmatter, registry column, and deterministic list ordering</td></tr><tr><td>00073-test-implementation-agent-segregation</td><td>00073</td><td>Test and Implementation Agent Segregation in Orchestrator Dispatch</td></tr><tr><td>00074-enable-testing-features-config-flag</td><td>00074</td><td>Configurable Testing Features Toggle to Enable or Disable Test Generation, Execution, and Subagent Segregation</td></tr><tr><td>00075-fresh-context-subagent-judge</td><td>00075</td><td>Fresh-Context Subagent Judge for Qualitative Conformance and Code Quality Evaluation</td></tr><tr><td>00076-fresh-context-subagent-code-review-fix-loop</td><td>00076</td><td>Fresh-Context Subagent Code Review and Local Autonomous Fix Loop</td></tr><tr><td>00077-sdw-spec-bugfix-type-and-router-intent</td><td>00077</td><td>Bugfix Specification Type and Router Intent Support</td></tr><tr><td>00078-sdw-harness-adapters-and-agent-agnostic-dispatch</td><td>00078</td><td>SDW Harness Adapters and Agent-Agnostic Subagent Dispatch</td></tr><tr><td>00079-sdw-retro-autonomous-candidate-generation-and-pipeline-learning</td><td>00079</td><td>SDW Retro Autonomous Candidate Generation and Pipeline Execution Learning</td></tr><tr><td>00080-us-97-always-carry-the-scm-closing-refe</td><td>00080</td><td>Always carry the SCM closing reference for specs imported from a provider (incl. cross-repo items)</td></tr><tr><td>00081-us-99-sdw-run-reviewer-prompt-does-not</td><td>00081</td><td>sdw-run: reviewer prompt does not enumerate allowed finding severities; review submit rejects nitpick</td></tr><tr><td>00082-us-100-sdw-spec-index-specs-md-round-tr</td><td>00082</td><td>sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes)</td></tr><tr><td>00083-us-101-sdw-run-task-prompt-evidence-sch</td><td>00083</td><td>sdw-run: task prompt Evidence Schema omits required tests[] entry shape (name/status), causing first-pass task finish rejections</td></tr><tr><td>00084-us-102-sdw-run-dag-target-files-omit-sp</td><td>00084</td><td>sdw-run: DAG target files omit spec-named production files and documentation files required by doc ACs</td></tr><tr><td>00085-us-105-feat-llm-model-configuration-per</td><td>00085</td><td>feat: llm model configuration per agent role (llmConfig)</td></tr><tr><td>00086-skill-evals</td><td>00086</td><td>Skill Evals — Per-Skill Evaluation Cases and Validation Gate</td></tr><tr><td>00087-repair-skill-eval-gate</td><td>00087</td><td>Repair Skill-Eval Gate and Eval Content Defects</td></tr><tr><td>00088-llm-model-canonical-validation</td><td>00088</td><td>LLM Model Canonical-Name Validation</td></tr><tr><td>00089-us-114-feat-product-constitution-option</td><td>00089</td><td>feat: product constitution — optional auto-maintained current-state document (sdw-project skill)</td></tr><tr><td>00090-fix-sdw-project-constitution-coarse-feat</td><td>00090</td><td>fix: sdw-project constitution coarse feature areas and agent-synthesized current state</td></tr><tr><td>00091-feat-add-dsh-deepseek-harness-as-an-auto</td><td>00091</td><td>feat: add dsh harness adapter and refresh official CLI dispatch parameters</td></tr><tr><td>00092-sdw-static-site-github-pages</td><td>00092</td><td>SDW static presentation site (GitHub Pages) mirroring workflow-skills</td></tr><tr><td>00093-sdw-run-sandbox-promote</td><td>00093</td><td>SDW Run Sandbox Promote: Apply a Successful Sandboxed Run to the Real Workspace</td></tr><tr><td>00094-fix-sdw-run-dispatch-envelopes-hide-reso</td><td>00094</td><td>fix: sdw-run dispatch envelopes hide resolved llmConfig model/effort and sandbox follow-up commands omit --root</td></tr><tr><td>00095-fix-sdw-batch-to-await-pull-request-conv</td><td>00095</td><td>fix: sdw-batch shall await pull-request convergence and merge before starting the next queued spec</td></tr><tr><td>00096-us-106-fix-ship-convergence-fails-on-ol</td><td>00096</td><td>fix: ship convergence fails on older gh without pr checks --json support</td></tr><tr><td>00097-us-47-00030-sdw-complexity-gated-dag-pl</td><td>00097</td><td>[00030] SDW Complexity-Gated DAG Planning with Split Advisory and Parallelizable Flag</td></tr><tr><td>00098-us-48-brainstorm-multi-agent-parallel-f</td><td>00098</td><td>Brainstorm: multi-agent parallel features via sandboxes plus a coordinator merge to develop</td></tr><tr><td>00099-us-129-sdw-ship-pr-convergence-declares</td><td>00099</td><td>sdw-ship-pr convergence declares success before CI checks finish</td></tr><tr><td>00100-us-130-sdw-run-step-8-cannot-forward-ac</td><td>00100</td><td>sdw-run Step 8 cannot forward --ack-prepare (prePrDiscovery=block uncompletable via sdw-run)</td></tr><tr><td>00101-us-131-run-state-status-stays-failed-af</td><td>00101</td><td>Run state status stays failed after successful direct ship and merge</td></tr><tr><td>00102-us-132-review-fix-fence-rejects-regress</td><td>00102</td><td>Review-fix fence rejects regression test files omitted from fixer envelope</td></tr><tr><td>00103-us-133-fixer-brief-omits-verification-p</td><td>00103</td><td>Fixer brief omits verification.passed evidence schema required by fix-finish</td></tr><tr><td>00104-us-134-constitution-area-inference-misa</td><td>00104</td><td>Constitution area inference misassigns specs by incidental title keywords</td></tr><tr><td>00105-us-141-improve-spec-brief-quality-so-im</td><td>00105</td><td>Improve spec/brief quality so implementation passes review in 1-2 rounds: invariant-rich specs, implementer sweep, adversarial tests, fixer re-audit</td></tr><tr><td>00106-us-142-raise-default-conformance-gate-s</td><td>00106</td><td>Raise default conformance gate scoreMin from 8 to 9 (config schema/defaults, code fallbacks, README, website, docs)</td></tr><tr><td>00107-us-145-retro-retro-001-sdw-batch-resume</td><td>00107</td><td>Retro RETRO-001: sdw-batch resume must reconcile paused run before already-implemented registry skip</td></tr><tr><td>00108-us-146-retro-retro-002-sdw-ship-pr-merg</td><td>00108</td><td>Retro RETRO-002: sdw-ship-pr merge must wait for required checks to settle (auto-merge semantics)</td></tr><tr><td>00109-us-147-retro-retro-003-close-verified-d</td><td>00109</td><td>Retro RETRO-003: close verified-delivered tracker issues on integration-branch merge</td></tr><tr><td>00110-us-148-retro-retro-004-host-agents-md-a</td><td>00110</td><td>Retro RETRO-004: host AGENTS.md add website/docs sync and island regeneration rule (host-only, no product skill change)</td></tr><tr><td>00111-us-149-retro-retro-005-document-review</td><td>00111</td><td>Retro RETRO-005: document review-loop exhaustion recovery (--review-max-iterations resume) in run/batch protocols</td></tr><tr><td>00112-us-151-after-promoting-a-sandboxed-run</td><td>00112</td><td>After promoting a sandboxed run, ask developer whether to remove the promoted sandbox files</td></tr><tr><td>00113-us-153-sdw-batch-guarantee-next-run-rel</td><td>00113</td><td>sdw-batch: guarantee next run reloads harness changed by previous spec (harness-change notice + reload record)</td></tr><tr><td>00114-us-154-website-dedicated-page-rendering</td><td>00114</td><td>Website: dedicated page rendering the current constitution, linked from the main page</td></tr><tr><td>00116-us-157-fault-injection-gate-prove-tests</td><td>00116</td><td>Fault injection gate: prove tests can fail for the right reason (lean successor to archived spec 00018)</td></tr><tr><td>00117-us-160-config-option-autocleanupfeature</td><td>00117</td><td>Config option autoCleanUpFeatureBranchesAfterMergedPR: delete feature branches after merged PR + sync, never protected branches</td></tr><tr><td>00118-us-162-review-loop-proactive-same-class</td><td>00118</td><td>Review loop: proactive same-class sweep in fixer prompts + defect-class hint in reviewer prompts (prompt/protocol only)</td></tr><tr><td>00119-us-170-retro-retro-101-formalize-split</td><td>00119</td><td>Retro RETRO-101: formalize split-judge completion for truncated Step 5 diffs</td></tr><tr><td>00120-us-171-retro-retro-102-sdw-run-resume-m</td><td>00120</td><td>Retro RETRO-102: sdw-run resume must re-drive ship convergence/merge for review_pending runs</td></tr><tr><td>00121-us-172-retro-retro-103-update-pr-descri</td><td>00121</td><td>Retro RETRO-103: update PR descriptions via REST pulls endpoint (GraphQL Projects deprecation)</td></tr><tr><td>00122-us-173-retro-retro-104-pin-worker-envir</td><td>00122</td><td>Retro RETRO-104: pin worker environment determinism (Node 22, clean NODE_TEST_CONTEXT, memo PATH) in dispatch prompts</td></tr><tr><td>00123-us-174-retro-retro-105-allow-no-change</td><td>00123</td><td>Retro RETRO-105: allow no-change task completion in task finish for already-satisfied tasks</td></tr><tr><td>00124-us-179-llmconfig-xhigh-max-default-effort</td><td>00124</td><td>Add xhigh, max, and default effort options to llmConfig</td></tr><tr><td>00125-us-182-ship-pr-resolution-llm-model-attribution</td><td>00125</td><td>sdw-ship-pr resolution comments show &#39;LLM model: sdw-ship-pr&#39; instead of acting agent canonical model</td></tr><tr><td>00126-us-185-task-prompt-spec-prefix-id</td><td>00126</td><td>Prefix generated task prompt ids with the spec number (e.g. 00124-task-1-impl)</td></tr><tr><td>00127-us-188-analysis-sdw-run-token-load-per</td><td>00127</td><td>Analysis: sdw-run token load per dispatch and safe line-count reduction (v0.11.0 baseline)</td></tr><tr><td>00128-sdw-ship-pr-native-check-watch-never-ass</td><td>00128</td><td>sdw-ship-pr native check watch never associates Actions runs on gh without pr checks --json and can block unbounded on a queued run</td></tr><tr><td>00129-us-193-sdw-retro-session-transcript-fin</td><td>00129</td><td>sdw-retro: session transcript finder misses the current OpenCode session (roots exclude the opencode data directory)</td></tr><tr><td>00130-us-195-sdw-run-prompt-hash-pins-embed-c</td><td>00130</td><td>sdw-run prompt hash pins embed checkout-absolute paths and fail on other machines</td></tr><tr><td>00131-us-194-sdw-spec-import-synthesized-acce</td><td>00131</td><td>sdw-spec import: synthesized acceptance criteria are malformed EARS from checklist text</td></tr><tr><td>00132-us-197-sdw-ship-pr-convergence-waits-lo</td><td>00132</td><td>sdw-ship-pr: convergence waits log no progress, so healthy native-watch and poll waits look like hangs</td></tr><tr><td>00133-us-201-harness-auto-detection-add-agy-d</td><td>00133</td><td>Harness auto-detection: add agy, dsh, muse, grok/Cursor SDK and refresh the adapter matrix</td></tr><tr><td>00134-us-200-feat-reconstructable-constitutio</td><td>00134</td><td>feat: reconstructable constitution — detailed current-state bundle + experimental reverse-specs generated only from constitution</td></tr><tr><td>00135-us-200-reverse-specs-from-constitution-only</td><td>00135</td><td>feat: experimental reverse-specs generated only from constitution</td></tr><tr><td>00136-us-206-feat-sdw-memory-sdw-rules-query</td><td>00136</td><td>feat(sdw-memory, sdw-rules): query constitution and execution history to enrich spec authoring and task/fix loops</td></tr><tr><td>00137-us-207-fix-pr-check-wait-job-must-termi</td><td>00137</td><td>fix: PR-check wait job must terminate on empty/malformed check rollup, not loop unbounded</td></tr><tr><td>00138-us-208-fix-fail-fast-when-test-and-sdw</td><td>00138</td><td>fix: fail fast when test and sdw-run gates run under non-pinned Node (22.x required)</td></tr><tr><td>00139-us-209-fix-sdw-spec-import-stop-duplica</td><td>00139</td><td>fix(sdw-spec import): stop duplicating body AC section and fix closed-lexicon noun classification</td></tr><tr><td>00140-v01-us-210-chore-verify-and-remove-stale-me</td><td>00140</td><td>chore: verify and remove stale memo traps already fixed (batch, DAG, spec-index, gh, delivery)</td></tr><tr><td>00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory</td><td>00141</td><td>feat(sdw-spec, sdw-run, sdw-memory): every spec ends with memory reconciliation; forget traps fixed by the spec</td></tr><tr><td>00142-feat-sdw-run-turbo-short-path-skips-dag-</td><td>00142</td><td>feat(sdw-run): --turbo short path skips DAG, judge, and local code review; PR fix/converge loop retained; sdw-batch turboBatch auto/on/off</td></tr><tr><td>00143-us-217-fix-sdw-batch-sdw-run-re-delegat</td><td>00143</td><td>fix(sdw-batch, sdw-run): re-delegating a failed turbo run re-enters full DAG/judge path while mode stays locked turbo</td></tr><tr><td>00146-v01-us-220-feat-sdw-batch-status-auto-shows</td><td>00146</td><td>feat(sdw-batch): status auto-shows a queue table with batch state (or clear no-batch/paused messaging)</td></tr><tr><td>00148-v01-us-223-feat-sdw-project-init-llm-guided</td><td>00148</td><td>feat(sdw-project): init - LLM-guided new-project skeleton (config, skills, AGENTS.md, .sdw, constitution on, PROJECT.PRD draft, first specs)</td></tr><tr><td>00149-us-225-feat-sdw-spec-sdw-run-sdw-projec</td><td>00149</td><td>feat(sdw-spec, sdw-run, sdw-project): two-area spec, human prose on top and executor-grade agent instructions below, with enhanced constitution detailing</td></tr><tr><td>00152-affected-file-test-selection-foundation-</td><td>00152</td><td>affected-file test selection foundation: config, selector module, and during-run gates (split 00151-a of issue 235)</td></tr><tr><td>00153-affected-file-test-selection-completion-</td><td>00153</td><td>affected-file test selection completion worker prompts full-tests flag and docs (split 00151-b of issue 235)</td></tr><tr><td>00155-harness-autoload-refusals-doctor-warning</td><td>00155</td><td>harness autoload refusals doctor warning snippet single-source and install docs (split 00145-b of issue 215)</td></tr><tr><td>00156-sdw-config-init-optional-autoload-hint-p</td><td>00156</td><td>sdw-config init hint and autoload-plan ranked placement with already-configured detection (split 00154-a of issue 215)</td></tr><tr><td>00157-autoload-apply-insertion-idempotence-and</td><td>00157</td><td>autoload apply insertion idempotence and already-configured guard (split 00154-b of issue 215)</td></tr><tr><td>00158-us-228-docs-reposition-readme-website-a</td><td>00158</td><td>docs: reposition README/website around SDD + TDD with professional guardrails; drop workflow-skills remake framing</td></tr><tr><td>00161-us-234-feat-sdw-run-parallel-dag-dispat</td><td>00161</td><td>feat(sdw-run): parallel DAG dispatch of independent tasks behind enableParallelDAG (default false)</td></tr><tr><td>00162-us-237-feat-config-sdw-run-configurable</td><td>00162</td><td>feat(config,sdw-run): configurable DAG decomposition thresholds (dag.maxUnits, dag.maxAcsPerUnit, dag.maxFilesPerUnit)</td></tr><tr><td>00163-us-241-feat-sdw-batch-queue-table-shows</td><td>00163</td><td>feat(sdw-batch): queue table shows start/end/elapsed timing per item and whole queue</td></tr><tr><td>00164-us-242-fix-sdw-run-test-selection-dynam</td><td>00164</td><td>fix(sdw-run): test_selection dynamic-specifier check false-positives on string-embedded require(), forcing full suite for test-only changes</td></tr><tr><td>00165-us-243-fix-sdw-config-publish-retro-can</td><td>00165</td><td>fix(sdw-config): publish retro.candidateMode/Model/Effort in both config.schema.json copies to match DEFAULT_SCHEMA and sdw-retro consumer</td></tr><tr><td>00166-us-246-spec-template-full-title-on-top</td><td>00166</td><td>Spec template: full title on top, human prose, and one Implementation Plan area; remove legacy format compatibility and make the constitution format-independent</td></tr><tr><td>00167-us-247-fix-sdw-run-sdw-rules-gate-revie</td><td>00167</td><td>fix(sdw-run,sdw-rules): gate review-fix commits on verification; doctor must scan product-skill purity</td></tr><tr><td>00168-us-251-feat-sdw-run-pre-flight-stalenes</td><td>00168</td><td>feat(sdw-run): pre-flight staleness gate (block normal runs on registry-completed; Step 2 already-satisfied advisory)</td></tr><tr><td>00169-us-254-fix-sdw-run-dag-task-fences-can</td><td>00169</td><td>fix(sdw-run): DAG task fences can exclude spec-required files, caught only at Step 4 gate (config template sync)</td></tr><tr><td>00170-turbo-guardrail-resolution-split-00159-a</td><td>00170</td><td>configurable turbo guardrail limits: resolution, validation, and enforcement (split 00159-a of issue 232)</td></tr><tr><td>00171-turbo-guardrail-snapshot-docs-split-00159-b</td><td>00171</td><td>configurable turbo guardrail limits: manifest snapshot, run-state recording, docs and tests (split 00159-b of issue 232)</td></tr><tr><td>00172-scm-issue-create-two-layer-active-routing-split-00160-a</td><td>00172</td><td>SCM issue create, two-layer issue bodies, and active-run routing (split 00160-a of issue 233)</td></tr><tr><td>00173-scm-routing-fallback-tests-docs-split-00160-b</td><td>00173</td><td>SCM routing fallback tests and documentation sync (split 00160-b of issue 233)</td></tr><tr><td>00174-us-263-feat-sdw-run-give-every-dispatch</td><td>00174</td><td>feat(sdw-run): give every dispatched agent role a capability brief in its prompt</td></tr><tr><td>00175-us-265-feat-sdw-ship-pr-include-a-spec</td><td>00175</td><td>feat(sdw-ship-pr): include a spec delivery summary in generated PR bodies</td></tr><tr><td>00176-us-266-perf-sdw-run-sdw-batch-map-order</td><td>00176</td><td>perf(sdw-run,sdw-batch): map ordered-step deliverables into DAG tasks and stop non-target paths from inflating the turbo file count</td></tr><tr><td>00177-us-272-perf-sdw-run-slim-judge-review-loop</td><td>00177</td><td>perf(sdw-run): slim Step 5 judge (capped diff, no judge-internal full-suite rerun) and early-stop Step 7 review after clean round 1</td></tr><tr><td>00178-us-273-perf-sdw-run-ship-pr-dedupe-test-gates</td><td>00178</td><td>perf(sdw-run,sdw-ship-pr): dedupe Step 4 and Step 8 test gates via tree-hash gate record</td></tr><tr><td>00179-us-279-fix-sdw-ship-pr-stop-truncating</td><td>00179</td><td>fix(sdw-ship-pr): stop truncating the PR delivery summary and regenerate the PR body on reuse/push</td></tr><tr><td>00180-us-280-fix-sdw-ship-pr-observe-existing</td><td>00180</td><td>fix(sdw-ship-pr): observe existing PR state before pre-PR gates so resume after merge exits cleanly</td></tr><tr><td>00181-us-281-fix-sdw-spec-emit-the-invariants</td><td>00181</td><td>fix(sdw-spec): emit the Invariants &amp; Edge Cases scaffold exactly once on import</td></tr><tr><td>00182-us-282-fix-sdw-run-ordered-step-tasks-w</td><td>00182</td><td>fix(sdw-run): ordered-step tasks with no ACs can finish evidence validation</td></tr><tr><td>00183-us-287-fix-sdw-run-turbo-runs-persist-r</td><td>00183</td><td>fix(sdw-run): turbo runs persist required regression tests instead of discarding them</td></tr><tr><td>00184-us-288-fix-sdw-run-sdw-config-detect-ll</td><td>00184</td><td>fix(sdw-run,sdw-config): resolve llmConfig at each dispatch so mid-session model changes apply to the next dispatch</td></tr><tr><td>00185-us-289-fix-sdw-spec-issue-create-derive</td><td>00185</td><td>fix(sdw-spec): issue create derives the remote title from the body H1</td></tr><tr><td>00186-us-293-fix-sdw-run-turbo-target-file-re</td><td>00186</td><td>fix(sdw-run): turbo target-file resolution counts Exact-files declarations so the task write set covers the specification files</td></tr><tr><td>00187-us-294-fix-sdw-run-harness-detection-pr</td><td>00187</td><td>fix(sdw-run): harness detection prefers the running session over installed-harness markers so subagents inherit the session harness</td></tr><tr><td>00188-us-299-fix-sdw-project-reverse-specs-ge</td><td>00188</td><td>fix(sdw-project): reverse-specs generation fails authoring validation on prohibition-bearing areas</td></tr><tr><td>00189-us-300-fix-sdw-run-task-prompt-evidence</td><td>00189</td><td>fix(sdw-run): task prompt evidence schema omits exactFileWaivers and other task-finish fields workers need</td></tr><tr><td>00190-us-301-fix-sdw-run-generated-task-promp</td><td>00190</td><td>fix(sdw-run): generated task prompts contradict subagent finish ownership (Finish Command tells worker to run task finish, host owns submission)</td></tr><tr><td>00191-us-307-fix-sdw-run-command-mode-prompt</td><td>00191</td><td>fix(sdw-run): command-mode prompt template rewrite can silently no-op when template wording changes</td></tr><tr><td>00192-us-308-fix-sdw-run-stale-prompt-contrac</td><td>00192</td><td>fix(sdw-run): stale prompt-contract assertions outside task fence surface only after worker runs full suite</td></tr><tr><td>00193-us-312-fix-sdw-ship-pr-already-merged-o</td><td>00193</td><td>fix(sdw-ship-pr): already-merged observation shadows an open PR on reused head branches</td></tr><tr><td>00195-fix-sdw-spec-generator-generated-specs-m</td><td>00195</td><td>fix(sdw-spec generator): generated specs must be right at generation, not fail validation later</td></tr><tr><td>00194-us-315-sdw-run-dag-planner-task-write-s</td><td>00194</td><td>sdw-run dag_planner: task write-sets omit files the implementation actually needs</td></tr><tr><td>00144-v01-us-214-docs-website-youtube-tutorial-sc</td><td>00144</td><td>docs(website): SDW text tutorial guide covering all features and workflows (video-ready)</td></tr><tr><td>00196-fix-sdw-run-enforce-spec-declared-test-o</td><td>00196</td><td>fix(sdw-run): enforce spec-declared test obligations and exact-files list parsing</td></tr><tr><td>00197-us-317-feat-sdw-ship-pr-surface-live-pr</td><td>00197</td><td>feat(sdw-ship-pr): surface live progress while the code-review subagent runs (verbosity + pollable output)</td></tr></tbody>
 </table>
-<h1>Area — agent-entrypoints</h1>
-<h2>Current state</h2>
+<h1 id="area-agent-entrypoints">Area — agent-entrypoints</h1>
+<h2 id="current-state">Current state</h2>
 <p>agent-entrypoints is the always-loaded front door of SDW: sdw-router routes each prompt to the one skill it needs, and sdw-rules supplies the product rules every skill applies.</p>
 <ul>
 <li>sdw-router scans the canonical skills/ tree and installed .agents/skills/ skills, then matches prompt intent against its deterministic dispatch table instead of loading every skill into context.</li>
@@ -53,7 +267,7 @@
 <li>sdw-rules audit-spec scans a specification for scope creep and speculative abstraction, and log-trap records a verified trap through sdw-memory.</li>
 <li>The router routing matrix and routing table carry the constitution intent for sdw-project alongside the other skill dispatch rows, so project-rollup requests reach the owning skill directly.</li>
 </ul>
-<h2>Acceptance criteria</h2>
+<h2 id="acceptance-criteria">Acceptance criteria</h2>
 <ul>
 <li>AC1: The system shall serve as an always-autoloaded entrypoint routing agent tasks across all available skills.</li>
 <li>AC2: When a consumer project references the router from its AGENTS.md instructions, the system shall activate with a minimal context budget.</li>
@@ -79,36 +293,36 @@
 <li>AC9: If unrequested features or unnecessary code expansions are introduced, then the system shall flag them during review verification.</li>
 <li>AC10: When friction or an overengineering defect occurs during workflow execution, the system shall record the resolved trap in a lightweight anti-regression log.</li>
 </ul>
-<h2>Architecture &amp; stack</h2>
+<h2 id="architecture-stack">Architecture &amp; stack</h2>
 <ul>
 <li>Current stack choice: Node.js &gt;=22.20.0 &lt;23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.</li>
 <li>Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.</li>
 </ul>
-<h2>Business rules</h2>
+<h2 id="business-rules">Business rules</h2>
 <p>Local project skills under .agents/skills/ take priority over globally installed skills with the same name. Every product skill applies sdw-rules; routing honors an explicit skill invocation name directly. Ambiguous matches ask the user with a recommended default, and unmatched prompts pass through without interception.</p>
-<h2>Features / behavior</h2>
+<h2 id="features-behavior">Features / behavior</h2>
 <p>Scans canonical skills/ and installed .agents/skills/ trees and matches prompt intent against the routing matrix. Routes project-creation prompts to sdw-project init, specification authoring to sdw-spec, and implementation to sdw-run. Audits skill line budgets, cross-references, and scope discipline through sdw-rules subcommands.</p>
-<h2>Data &amp; state</h2>
+<h2 id="data-state">Data &amp; state</h2>
 <p>Reads skills/*/SKILL.md frontmatter and routing tables; reads .sdw/state only to detect active runs or batches and writes no state.</p>
-<h2>Configuration</h2>
+<h2 id="configuration">Configuration</h2>
 <p>Uses the shared .sdw/config.json (skillsRoot, scmProvider, active run/batch state discovery); the area adds no dedicated keys.</p>
-<h2>Interfaces</h2>
+<h2 id="interfaces">Interfaces</h2>
 <p>node skills/sdw-router/scripts/sdw_router.cjs scan|route &quot;&lt;prompt&gt;&quot; [--root &lt;path&gt;] [--json] node skills/sdw-rules/scripts/sdw_rules.cjs doctor|audit-spec &lt;spec&gt;|log-trap ...</p>
-<h2>Constraints</h2>
+<h2 id="constraints">Constraints</h2>
 <p>Node.js &gt;=22.20.0 &lt;23 with CommonJS .cjs modules and standard-library APIs only. Zero runtime npm dependencies; routing and rules remain harness-agnostic and file-based.</p>
-<h2>Vocabulary</h2>
+<h2 id="vocabulary">Vocabulary</h2>
 <ul>
 <li>Entrypoint: always-loaded skill routing each prompt to the matching skill.</li>
 <li>Dispatch table: deterministic mapping from prompt intent to skill invocation.</li>
 <li>Local skill priority: project .agents/skills/ copy overrides the global install.</li>
 </ul>
-<h2>Delivered features</h2>
+<h2 id="delivered-features-2">Delivered features</h2>
 <table>
 <thead><tr><th>Prefix</th><th>Feature</th></tr></thead>
 <tbody><tr><td>00003</td><td>SDW Router Autoload Skill</td></tr><tr><td>00008</td><td>SDW Rules Shared Skill — Simplicity, Scope Enclosure, and Anti-Overengineering</td></tr></tbody>
 </table>
-<h1>Area — general</h1>
-<h2>Current state</h2>
+<h1 id="area-general">Area — general</h1>
+<h2 id="current-state-2">Current state</h2>
 <p>general collects cross-cutting execution controls that no single sdw-* skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration.</p>
 <ul>
 <li>Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane repositories, with post-merge synchronization keeping the work branch current after a pull request merges.</li>
@@ -140,7 +354,7 @@
 <li>Turbo size guardrails are configurable: turboGuardrailMaxAcs (default 15) and turboGuardrailMaxTargetFiles (default 6) in .sdw/config.json, resolved through one shared path by batch auto selection and single-run --turbo, and validated by sdw-config check, which rejects negative, non-integer, or wrong-typed values naming the key; absent keys keep the 15/6 behaviour exactly (00170).</li>
 <li>A batch snapshots the resolved guardrail limits into its manifest policy at creation, so mid-batch config edits cannot change an in-flight batch and legacy manifests resume on 15/6; each item&#39;s modeDecision and the Step 3 run state record the applied limits for pass, auto-fallback, refusal, and forced-bypass outcomes (00171).</li>
 </ul>
-<h2>Requirements</h2>
+<h2 id="requirements">Requirements</h2>
 <ul>
 <li>work lane: where feature branches start and where the repository returns after delivery.</li>
 <li>integration lane: where the pull request merges.</li>
@@ -155,7 +369,7 @@
 <li>Spec 00007 (worker project provisioning) folded into area sdw-security-checks — its long title contains &quot;credentials kept worker-local&quot;, matching the security|secret|credential family.</li>
 <li>Spec 00008 (MVP first functional version) folded into a packaging area.</li>
 </ul>
-<h2>Acceptance criteria</h2>
+<h2 id="acceptance-criteria-2">Acceptance criteria</h2>
 <ul>
 <li>AC1: The system shall remove the static evidence-count formula round(verifiedAcs/totalAcs*10) from Step 5 conformance scoring.</li>
 <li>AC2: The system shall assess conformance by delegating scoring to an LLM judge invoked with a fenced context.</li>
@@ -595,12 +809,12 @@
 <li>A document that still says &quot;15 ACs and 6 files&quot; without the config keys, or a hand-edited island: expect the docs/site assertion or the build-site consistency check to fail.</li>
 <li>Invalid configured limits: expect batch start to fail closed naming the key through companion 00170-a validation; this split asserts the failure surfaces but adds no validation of its own.</li>
 </ul>
-<h2>Architecture &amp; stack</h2>
+<h2 id="architecture-stack-2">Architecture &amp; stack</h2>
 <ul>
 <li>Current stack choice: Node.js &gt;=22.20.0 &lt;23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.</li>
 <li>Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.</li>
 </ul>
-<h2>Features / behavior</h2>
+<h2 id="features-behavior-2">Features / behavior</h2>
 <ul>
 <li>Criterion 1: New/generated configs (sdw-config init/seed/sync defaults, schema defaults, doctor defaults) shall default scoreMin to 9.</li>
 <li>Criterion 2: Code fallbacks used when scoreMin is absent (sdw-run settings/scoring, sandbox threshold, sdw-ship-pr run-state gate) shall resolve to 9.</li>
@@ -619,7 +833,7 @@
 <li>The parent specification (00159, issue #232) makes turboGuardrailMaxAcs and turboGuardrailMaxTargetFiles configurable. Configurability alone is not enough: a batch manifest is long-lived, so a config edit while it runs would silently change the guardrail for later items unless the resolved limits are snapshotted at creation; a run state that records only AC and target-file counts cannot explain which limit produced a refusal or a bypassed warning; and no consumer can trust the feature while the docs still say the limits are fixed and the tests only exercise constants. This split closes those gaps without re-opening the config or resolution work.</li>
 <li>skills/sdw-batch/SKILL.md, skills/sdw-batch/references/batch_protocol.md, the skills/sdw-run turbo documentation, FEATURES.md, and the generated site describe the configurable limits, their defaults, and the snapshot rule.</li>
 </ul>
-<h2>Configuration</h2>
+<h2 id="configuration-2">Configuration</h2>
 <ul>
 <li>AC2: The system shall resolve defaults from the branching.strategy presets trunk, github, develop, gitflow, and gitlab, defaulting to trunk.</li>
 <li>AC11: The system shall resolve the sdw-ship-pr pull request base branch and the sdw-code-review review base from branching.integrationBranch.</li>
@@ -643,7 +857,7 @@
 <li>Producers: the batch local reader in batch_queue.cjs (manifest policy snapshot and per-item modeDecision) and the Step 3 turbo block in sdw_run.cjs (step output and state.turboFallback). Companion 00170-a produces the resolved limit values; this split never produces a second default.</li>
 <li>Ordering keys: the manifest policy snapshot taken at batch creation is authoritative for the life of the batch; the CLI --turbo switch outranks the snapshot, and the snapshot outranks live config. Each item&#39;s modeDecision is written before delegation and reused verbatim on resume, then finalized with post-run counts. No timestamp or mtime participates; the creation-time snapshot is the only ordering boundary. Run-state limit values are historical records of the Step 3 decision, not inputs to a resumed run, because state.mode is locked.</li>
 </ul>
-<h2>Interfaces</h2>
+<h2 id="interfaces-2">Interfaces</h2>
 <ul>
 <li>AC10: If a test authoring task attempts to submit evidence containing modified production files, then the system shall reject the submission with an actionable error and exit code 1.</li>
 <li>AC16: Where codeReview.maxIterations is specified via CLI flag --review-max-iterations, the orchestrator shall override the configuration value for the active run.</li>
@@ -654,33 +868,33 @@
 <li>Consumers: workers and hosts reading prompt files (display only); run state taskStates keyed by canonical task id; task finish --task &lt;id&gt; CLI; evidence validator taskId; prompt/evidence filename builders; SDW_TASK_ID environment. All consumers keep the bare canonical id.</li>
 <li>Ordering keys: the manifest policy snapshot taken at batch creation is authoritative for the life of the batch; the CLI --turbo switch outranks the snapshot, and the snapshot outranks live config. Each item&#39;s modeDecision is written before delegation and reused verbatim on resume, then finalized with post-run counts. No timestamp or mtime participates; the creation-time snapshot is the only ordering boundary. Run-state limit values are historical records of the Step 3 decision, not inputs to a resumed run, because state.mode is locked.</li>
 </ul>
-<h2>Business rules</h2>
+<h2 id="business-rules-2">Business rules</h2>
 <ul>
 <li>Configuration defaults resolve deterministically when keys are absent; explicit configured values are preserved.</li>
 <li>Run state is file-based under .sdw/state/ and remains portable across harnesses.</li>
 <li>Branching presets and integration lanes are configuration-driven; protected branches are never deleted.</li>
 <li>Conformance scoring uses an LLM judge fenced to acceptance criteria plus diff; scoreMin defaults to 9.</li>
 </ul>
-<h2>Data &amp; state</h2>
+<h2 id="data-state-2">Data &amp; state</h2>
 <ul>
 <li>Persists .sdw/config.json, .sdw/config.schema.json, .sdw/state/ run and batch state, and step artifacts; defaults resolve when keys are absent.</li>
 </ul>
-<h2>Constraints</h2>
+<h2 id="constraints-2">Constraints</h2>
 <ul>
 <li>Node.js &gt;=22.20.0 &lt;23 with CommonJS .cjs modules and standard-library APIs only.</li>
 <li>Zero runtime npm dependencies and portable paths inside the project root.</li>
 </ul>
-<h2>Vocabulary</h2>
+<h2 id="vocabulary-2">Vocabulary</h2>
 <ul>
 <li>general: product area documented in the Product Constitution.</li>
 </ul>
-<h2>Delivered features</h2>
+<h2 id="delivered-features-3">Delivered features</h2>
 <table>
 <thead><tr><th>Prefix</th><th>Feature</th></tr></thead>
 <tbody><tr><td>00027</td><td>LLM-Judge Conformance Scoring</td></tr><tr><td>00040</td><td>SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync</td></tr><tr><td>00041</td><td>Versioned spec files for creation, editing, and drift repair</td></tr><tr><td>00042</td><td>Reduce repeated full test suite runs during task implementation</td></tr><tr><td>00063</td><td>Orchestrator checkpoint commits must verify the run branch</td></tr><tr><td>00069</td><td>DAG planning must not invent target files</td></tr><tr><td>00072</td><td>Specification priority ordering: validated priority frontmatter, registry column, and deterministic list ordering</td></tr><tr><td>00073</td><td>Test and Implementation Agent Segregation in Orchestrator Dispatch</td></tr><tr><td>00074</td><td>Configurable Testing Features Toggle to Enable or Disable Test Generation, Execution, and Subagent Segregation</td></tr><tr><td>00075</td><td>Fresh-Context Subagent Judge for Qualitative Conformance and Code Quality Evaluation</td></tr><tr><td>00076</td><td>Fresh-Context Subagent Code Review and Local Autonomous Fix Loop</td></tr><tr><td>00078</td><td>SDW Harness Adapters and Agent-Agnostic Subagent Dispatch</td></tr><tr><td>00085</td><td>feat: llm model configuration per agent role (llmConfig)</td></tr><tr><td>00086</td><td>Skill Evals — Per-Skill Evaluation Cases and Validation Gate</td></tr><tr><td>00087</td><td>Repair Skill-Eval Gate and Eval Content Defects</td></tr><tr><td>00088</td><td>LLM Model Canonical-Name Validation</td></tr><tr><td>00091</td><td>feat: add dsh harness adapter and refresh official CLI dispatch parameters</td></tr><tr><td>00096</td><td>fix: ship convergence fails on older gh without pr checks --json support</td></tr><tr><td>00097</td><td>[00030] SDW Complexity-Gated DAG Planning with Split Advisory and Parallelizable Flag</td></tr><tr><td>00098</td><td>Brainstorm: multi-agent parallel features via sandboxes plus a coordinator merge to develop</td></tr><tr><td>00101</td><td>Run state status stays failed after successful direct ship and merge</td></tr><tr><td>00102</td><td>Review-fix fence rejects regression test files omitted from fixer envelope</td></tr><tr><td>00103</td><td>Fixer brief omits verification.passed evidence schema required by fix-finish</td></tr><tr><td>00104</td><td>Constitution area inference misassigns specs by incidental title keywords</td></tr><tr><td>00105</td><td>Improve spec/brief quality so implementation passes review in 1-2 rounds: invariant-rich specs, implementer sweep, adversarial tests, fixer re-audit</td></tr><tr><td>00106</td><td>Raise default conformance gate scoreMin from 8 to 9 (config schema/defaults, code fallbacks, README, website, docs)</td></tr><tr><td>00112</td><td>After promoting a sandboxed run, ask developer whether to remove the promoted sandbox files</td></tr><tr><td>00114</td><td>Website: dedicated page rendering the current constitution, linked from the main page</td></tr><tr><td>00116</td><td>Fault injection gate: prove tests can fail for the right reason (lean successor to archived spec 00018)</td></tr><tr><td>00117</td><td>Config option autoCleanUpFeatureBranchesAfterMergedPR: delete feature branches after merged PR + sync, never protected branches</td></tr><tr><td>00118</td><td>Review loop: proactive same-class sweep in fixer prompts + defect-class hint in reviewer prompts (prompt/protocol only)</td></tr><tr><td>00124</td><td>Add xhigh, max, and default effort options to llmConfig</td></tr><tr><td>00126</td><td>Prefix generated task prompt ids with the spec number (e.g. 00124-task-1-impl)</td></tr><tr><td>00133</td><td>Harness auto-detection: add agy, dsh, muse, grok/Cursor SDK and refresh the adapter matrix</td></tr><tr><td>00134</td><td>feat: reconstructable constitution — detailed current-state bundle + experimental reverse-specs generated only from constitution</td></tr><tr><td>00135</td><td>feat: experimental reverse-specs generated only from constitution</td></tr><tr><td>00137</td><td>fix: PR-check wait job must terminate on empty/malformed check rollup, not loop unbounded</td></tr><tr><td>00140</td><td>chore: verify and remove stale memo traps already fixed (batch, DAG, spec-index, gh, delivery)</td></tr><tr><td>00152</td><td>affected-file test selection foundation: config, selector module, and during-run gates (split 00151-a of issue 235)</td></tr><tr><td>00153</td><td>affected-file test selection completion worker prompts full-tests flag and docs (split 00151-b of issue 235)</td></tr><tr><td>00155</td><td>harness autoload refusals doctor warning snippet single-source and install docs (split 00145-b of issue 215)</td></tr><tr><td>00157</td><td>autoload apply insertion idempotence and already-configured guard (split 00154-b of issue 215)</td></tr><tr><td>00158</td><td>docs: reposition README/website around SDD + TDD with professional guardrails; drop workflow-skills remake framing</td></tr><tr><td>00166</td><td>Spec template: full title on top, human prose, and one Implementation Plan area; remove legacy format compatibility and make the constitution format-independent</td></tr><tr><td>00170</td><td>configurable turbo guardrail limits: resolution, validation, and enforcement (split 00159-a of issue 232)</td></tr><tr><td>00171</td><td>configurable turbo guardrail limits: manifest snapshot, run-state recording, docs and tests (split 00159-b of issue 232)</td></tr><tr><td>00144</td><td>docs(website): SDW text tutorial guide covering all features and workflows (video-ready)</td></tr></tbody>
 </table>
-<h1>Area — packaging</h1>
-<h2>Current state</h2>
+<h1 id="area-packaging">Area — packaging</h1>
+<h2 id="current-state-3">Current state</h2>
 <p>packaging keeps SDW distributable as plain Markdown and Node.js files, installable through several topologies without dependence on any single harness, vendor runtime, or IDE.</p>
 <ul>
 <li>The repository ships skills as portable files that any agent or harness can consume directly; distribution is an optional convenience channel, never a runtime dependency.</li>
@@ -690,7 +904,7 @@
 <li>Packaging verification checks that distributed skill trees stay complete and consistent, including per-skill evaluation files validated by the packaging gate.</li>
 <li>No component depends on a specific harness or vendor runtime: installers and resolvers treat harness-specific locations as deployment facts, not product requirements.</li>
 </ul>
-<h2>Acceptance criteria</h2>
+<h2 id="acceptance-criteria-3">Acceptance criteria</h2>
 <ul>
 <li>AC1: The system shall organize all distributable skills under skills/ with standard YAML frontmatter compatible with the npx skills package manager.</li>
 <li>AC2: When npx skills add is executed against the repository, the system shall expose discoverable skills for installation into agent customization directories.</li>
@@ -709,36 +923,36 @@
 <li>AC9: If neither local nor global skills directories exist on disk, then the system shall abort execution with an error indicating missing skills.</li>
 <li>AC10: When sdw-orch invokes helper scripts or delegated skills, the system shall locate target scripts via the resolved skills root rather than hardcoded workspace paths.</li>
 </ul>
-<h2>Architecture &amp; stack</h2>
+<h2 id="architecture-stack-3">Architecture &amp; stack</h2>
 <ul>
 <li>Current stack choice: Node.js &gt;=22.20.0 &lt;23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.</li>
 <li>Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.</li>
 </ul>
-<h2>Business rules</h2>
+<h2 id="business-rules-3">Business rules</h2>
 <p>Skill folders under skills/ are the canonical source; consumer installations copy them into .agents/skills/. Every skill keeps valid YAML frontmatter (name, description, invocation_names) and passes packaging validation. No-force installs preserve user-edited consumer files; only explicit --force overwrites them.</p>
-<h2>Features / behavior</h2>
+<h2 id="features-behavior-3">Features / behavior</h2>
 <p>Publishes distributable skills under skills/ and consumer installation layout under .agents/skills/. Generates the documentation catalog and skills-data island into docs/index.html from skill frontmatter. Supports local, global, and hybrid skill resolution.</p>
-<h2>Data &amp; state</h2>
+<h2 id="data-state-3">Data &amp; state</h2>
 <p>Reads skills/, package.json, and generator inputs; writes consumer .agents/skills/ installs and generated documentation artifacts.</p>
-<h2>Configuration</h2>
+<h2 id="configuration-3">Configuration</h2>
 <p>Uses shared .sdw/config.json skillsRoot resolution; the area declares no dedicated configuration keys.</p>
-<h2>Interfaces</h2>
+<h2 id="interfaces-3">Interfaces</h2>
 <p>npx skills add jpolvora/spec-driven-workflow -y installs skills into consumer directories. node scripts/build-site.cjs regenerates docs/index.html and the site catalog.</p>
-<h2>Constraints</h2>
+<h2 id="constraints-3">Constraints</h2>
 <p>Node.js &gt;=22.20.0 &lt;23 and standard-library-only packaging scripts; no runtime npm dependencies. Skill files remain plain Markdown and CommonJS files with portable relative paths.</p>
-<h2>Vocabulary</h2>
+<h2 id="vocabulary-3">Vocabulary</h2>
 <ul>
 <li>Consumer install: skills copied into a consumer project .agents/skills/.</li>
 <li>Upstream root: the canonical repository skills/ tree.</li>
 <li>Hybrid mode: canonical repo skills combined with global installed skills.</li>
 </ul>
-<h2>Delivered features</h2>
+<h2 id="delivered-features-4">Delivered features</h2>
 <table>
 <thead><tr><th>Prefix</th><th>Feature</th></tr></thead>
 <tbody><tr><td>00006</td><td>Packaging, Distribution, and Vercel Skills Compatibility</td></tr><tr><td>00026</td><td>Ensure Hybrid Mode Compatibility — Global and Local Skills Resolution</td></tr></tbody>
 </table>
-<h1>Area — review-quality</h1>
-<h2>Current state</h2>
+<h1 id="area-review-quality">Area — review-quality</h1>
+<h2 id="current-state-4">Current state</h2>
 <p>review-quality is sdw-code-review, the standalone deep reviewer for committed and uncommitted working-tree changes against an auto-detected base branch.</p>
 <ul>
 <li>run resolves its base from explicit --base, configured baseBranch, the tracking remote, local main/master, or a merge-base fallback, and inventories committed plus staged, unstaged, and untracked files.</li>
@@ -755,7 +969,7 @@
 <li>doctor validates skill integrity, git availability, and configuration readability before a caller depends on the review result.</li>
 <li>Reviewer and fixer stay separate roles: sdw-code-review reports, sdw-fixer remediates, and neither approves its own output.</li>
 </ul>
-<h2>Acceptance criteria</h2>
+<h2 id="acceptance-criteria-4">Acceptance criteria</h2>
 <ul>
 <li>AC1: The system shall provide a standalone skill sdw-code-review under skills/sdw-code-review/ adhering to the 3-Tier progressive disclosure standard.</li>
 <li>AC2: The system shall implement sdw-code-review using Node.js 22 CommonJS with zero external runtime npm dependencies.</li>
@@ -775,36 +989,36 @@
 <li>AC16: If critical or warning findings remain unresolved after maximum fix iterations, then the system shall return a non-zero exit code with the unresolved report.</li>
 <li>AC17: The system shall provide automated test coverage validating standalone execution, base branch auto-detection, report generation, and orchestrator delegation.</li>
 </ul>
-<h2>Architecture &amp; stack</h2>
+<h2 id="architecture-stack-4">Architecture &amp; stack</h2>
 <ul>
 <li>Current stack choice: Node.js &gt;=22.20.0 &lt;23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.</li>
 <li>Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.</li>
 </ul>
-<h2>Business rules</h2>
+<h2 id="business-rules-4">Business rules</h2>
 <p>Review findings cite concrete file and line evidence and separate blocking defects from suggestions. Review context is fenced to the target base, diff, and acceptance criteria; review never invents scope. Automated fixes remain bounded by configured review iterations.</p>
-<h2>Features / behavior</h2>
+<h2 id="features-behavior-4">Features / behavior</h2>
 <p>Provides standalone sdw-code-review review of committed or working-tree changes against a base reference. Emits structured findings and optional JSON reports for orchestrator or human consumption. Supports optional automated fix handoff within the review loop.</p>
-<h2>Data &amp; state</h2>
+<h2 id="data-state-4">Data &amp; state</h2>
 <p>Reads git diffs, target tree files, and optional reports; persists reports only to caller-selected paths with no dedicated state file.</p>
-<h2>Configuration</h2>
+<h2 id="configuration-4">Configuration</h2>
 <p>Review behavior and iteration limits are configured under codeReview in .sdw/config.json; --review-max-iterations overrides for a run.</p>
-<h2>Interfaces</h2>
+<h2 id="interfaces-4">Interfaces</h2>
 <p>node skills/sdw-code-review/scripts/sdw_code_review.cjs with base, target-root, report destination, auto-fix, and JSON options.</p>
-<h2>Constraints</h2>
+<h2 id="constraints-4">Constraints</h2>
 <p>Node.js &gt;=22.20.0 &lt;23 CommonJS with standard-library APIs only and zero runtime npm dependencies. Review stays read-only unless an explicit fix loop is requested.</p>
-<h2>Vocabulary</h2>
+<h2 id="vocabulary-4">Vocabulary</h2>
 <ul>
 <li>Code review: fresh-context review of a diff against acceptance criteria and quality rules.</li>
 <li>Finding: actionable defect or suggestion with severity and evidence.</li>
 <li>Review base: reference branch or commit the review diff starts from.</li>
 </ul>
-<h2>Delivered features</h2>
+<h2 id="delivered-features-5">Delivered features</h2>
 <table>
 <thead><tr><th>Prefix</th><th>Feature</th></tr></thead>
 <tbody><tr><td>00025</td><td>SDW Code Review Skill — Deep Working Directory Code Review, Actionable Fix Planning, and Orchestrator Delegation</td></tr></tbody>
 </table>
-<h1>Area — scm</h1>
-<h2>Current state</h2>
+<h1 id="area-scm">Area — scm</h1>
+<h2 id="current-state-5">Current state</h2>
 <p>scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request.</p>
 <ul>
 <li>scmProvider in .sdw/config.json selects the active provider (github or azure-devops); none disables remote operations safely, and skills authenticate with the selected provider CLI instead of guessing whichever CLI exists.</li>
@@ -818,7 +1032,7 @@
 <li>While an sdw-run or sdw-batch is active and SCM is configured and authenticated, spec/issue authoring creates only the remote issue and leaves git status and the branch byte-identical; when SCM is unavailable it falls back to a local specification with a one-line notice naming the reason and starts no interactive login, and with no active run routing is unchanged (00172, 00173).</li>
 <li>The static presentation site lives under docs/ and is published through GitHub Pages: scripts/build-site.cjs stamps the packaging version from package.json into the footer, regenerates the skills-data island (never hand-edited), and renders the dedicated constitution page from the .sdw/specs/constitution sources.</li>
 </ul>
-<h2>Requirements</h2>
+<h2 id="requirements-2">Requirements</h2>
 <ul>
 <li>none (default): SCM integration is disabled. Every SCM-dependent operation is skipped or ignored where applicable, and the skip is reported to the user. The workflow proceeds with local-only behavior; no CLI is probed for execution beyond the capability report.</li>
 <li>github: only the GitHub implementation is used, exclusively through the gh CLI — importing and loading specifications from issues and querying pull request results. The az CLI is never invoked.</li>
@@ -831,7 +1045,7 @@
 <li>skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs lines 89-97 hold the keyword map and the matcher; lines 112-130 read id/source; line 186 returns an explicit --body unchanged; lines 1155-1156 throw pre-PR gate failures before push.</li>
 <li>Vault traps applied: closing-keyword-needs-default-branch (a closing reference is inert unless the pull request targets the default branch, so the gate reasons about presence, not merge outcome) and spec-id-collides-with-issue-number (id must stay the provider item id).</li>
 </ul>
-<h2>Acceptance criteria</h2>
+<h2 id="acceptance-criteria-5">Acceptance criteria</h2>
 <ul>
 <li>AC1: The system shall provide GitHub Actions workflow files under .github/workflows/ covering continuous integration, agentic code review, and release distribution.</li>
 <li>AC2: When a pull request is opened, synchronized, or reopened, the CI workflow shall validate every specification in `.sdw/ in authoring mode.</li>
@@ -934,53 +1148,53 @@
 <li>No active run or batch with SCM configured and authenticated: expect today&#39;s routing unchanged (issue wording to SCM, spec wording local), with no active-run default applied.</li>
 <li>A document that still describes only local authoring, or a hand-edited skills-data island: expect the site tests or the build-site consistency check to fail.</li>
 </ul>
-<h2>Architecture &amp; stack</h2>
+<h2 id="architecture-stack-5">Architecture &amp; stack</h2>
 <ul>
 <li>Current stack choice: Node.js &gt;=22.20.0 &lt;23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.</li>
 <li>Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.</li>
 </ul>
-<h2>Features / behavior</h2>
+<h2 id="features-behavior-5">Features / behavior</h2>
 <ul>
 <li>Pin and document the routing behaviour around the new SCM issue creation path: while no run or batch is active, routing stays exactly as today (issue wording to SCM in two-layer format, spec wording to a local specification); while a run or batch is active but SCM is unconfigured or unauthenticated, authoring falls back to a local specification with a one-line notice naming the reason and no interactive login; and the router, spec, contract, feature, and site documentation describe that contract. This split (00160-b) delivers parent 00160 AC6-AC9, renumbered locally AC1-AC4; companion 00172-a delivers parent AC1-AC5 (provider create, remote-only authoring, active-run detection, router wiring, import round-trip).</li>
 <li>In scope, split from parent specification 00160 as its AC6-AC9 (renumbered AC1-AC4 in Part 2 with an explicit parent mapping): router regression tests in tests/sdw_router_issue_default.test.cjs for inactive routing unchanged and for the unconfigured/unauthenticated fallback with notice, consuming companion 00172-a&#39;s wiring; and the documentation sync from parent step 6 (skills/sdw-router/SKILL.md, skills/sdw-router/references/routing_table.md, skills/sdw-spec/SKILL.md, skills/sdw-spec/references/scm_contract.md, FEATURES.md, docs/index.html), including regenerating the skills-data island with node scripts/build-site.cjs and running the site tests.</li>
 </ul>
-<h2>Configuration</h2>
+<h2 id="configuration-5">Configuration</h2>
 <ul>
 <li>AC9: If the specification file cannot be read or the provider is unsupported, then the system shall omit the closing keyword, record issueLink.present as false, and continue the ship without failing it.</li>
 <li>skills/sdw-spec/scripts/providers/github.cjs already returns url; providers/ado.cjs returns data.url or _links.html.href, from which organization and project are derivable.</li>
 <li>Producers: ScmProvider.createWorkItem (base, GitHub, Azure DevOps) produces the remote item; synthesizeCanonicalSpec() produces the dual-layer body; isRunOrBatchActive(config) produces the router signal; checkScmCapability() produces the authentication signal.</li>
 </ul>
-<h2>Business rules</h2>
+<h2 id="business-rules-5">Business rules</h2>
 <ul>
 <li>scmProvider: none disables every SCM-dependent operation, reports the skip, and leaves local workflows running.</li>
 <li>GitHub uses the gh CLI and Azure DevOps uses the az CLI exclusively; unsupported providers fail closed with a named reason.</li>
 <li>Provider base branch comes from branching.integrationBranch; closing references derive only from stored specification coordinates.</li>
 </ul>
-<h2>Data &amp; state</h2>
+<h2 id="data-state-5">Data &amp; state</h2>
 <ul>
 <li>Reads .sdw/config.json SCM settings and spec frontmatter coordinates (id, source, sourceIssue, sourceRepo, sourceOrg, sourceProject, sourceUrl); remote issue dedupe records live under .sdw/state/scm-created/.</li>
 </ul>
-<h2>Interfaces</h2>
+<h2 id="interfaces-5">Interfaces</h2>
 <ul>
 <li>node skills/sdw-spec/scripts/scm_provider_contract.cjs provider contract; GitHub/Azure DevOps adapters under skills/sdw-spec/scripts/providers/.</li>
 <li>Provider CLI calls: gh issue ... and az boards work-item ...; sdw-spec import and sdw-spec issue create consume the contract.</li>
 </ul>
-<h2>Constraints</h2>
+<h2 id="constraints-5">Constraints</h2>
 <ul>
 <li>Node.js &gt;=22.20.0 &lt;23 with CommonJS .cjs modules and standard-library APIs only.</li>
 <li>Zero runtime npm dependencies and portable paths inside the project root.</li>
 </ul>
-<h2>Vocabulary</h2>
+<h2 id="vocabulary-5">Vocabulary</h2>
 <ul>
 <li>scm: product area documented in the Product Constitution.</li>
 </ul>
-<h2>Delivered features</h2>
+<h2 id="delivered-features-6">Delivered features</h2>
 <table>
 <thead><tr><th>Prefix</th><th>Feature</th></tr></thead>
 <tbody><tr><td>00011</td><td>GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution</td></tr><tr><td>00012</td><td>SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable</td></tr><tr><td>00051</td><td>issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id</td></tr><tr><td>00080</td><td>Always carry the SCM closing reference for specs imported from a provider (incl. cross-repo items)</td></tr><tr><td>00092</td><td>SDW static presentation site (GitHub Pages) mirroring workflow-skills</td></tr><tr><td>00172</td><td>SCM issue create, two-layer issue bodies, and active-run routing (split 00160-a of issue 233)</td></tr><tr><td>00173</td><td>SCM routing fallback tests and documentation sync (split 00160-b of issue 233)</td></tr></tbody>
 </table>
-<h1>Area — sdw-batch</h1>
-<h2>Current state</h2>
+<h1 id="area-sdw-batch">Area — sdw-batch</h1>
+<h2 id="current-state-6">Current state</h2>
 <p>sdw-batch coordinates a queue of specifications by delegating each item to sdw-run as an independent single-specification run; the batch only queues, waits, and records outcomes.</p>
 <ul>
 <li>run &lt;specPath...&gt; validates every specification path before creating anything, then writes the queue manifest at .sdw/state/batch-{batchId}.json with one entry per specification.</li>
@@ -997,7 +1211,7 @@
 <li>resume reconciles a paused item&#39;s run before applying the already-implemented registry skip, so a paused run is never stranded behind a completed registry row.</li>
 <li>When a completed item changes harness files, the batch records a harness-change notice and reload record before delegating the next item, so the next run starts from the reloaded harness.</li>
 </ul>
-<h2>Requirements</h2>
+<h2 id="requirements-3">Requirements</h2>
 <ul>
 <li>skills/sdw-batch/scripts/sdw_batch.cjs: follow-up stage after an item completes, manifest fields, queued-item creation, summary output.</li>
 <li>skills/sdw-batch/SKILL.md and skills/sdw-batch/references/batch_protocol.md: policy, manifest fields, depth bound.</li>
@@ -1005,7 +1219,7 @@
 <li>skills/sdw-config/references/config_spec.md, .sdw/config.json, .sdw/config.schema.json: retro.followUp.</li>
 <li>Tests: tests/sdw_batch_retro.test.cjs.</li>
 </ul>
-<h2>Acceptance criteria</h2>
+<h2 id="acceptance-criteria-6">Acceptance criteria</h2>
 <ul>
 <li>AC1: The system shall provide an sdw-batch skill whose SKILL.md references sdw-rules.</li>
 <li>AC2: The system shall provide scripts/sdw_batch.cjs with run &lt;specPath...&gt;, resume [batchId], and status [batchId] subcommands, accepting --root, --json, --batch-id, --continue-on-error, and --no-sync.</li>
@@ -1098,16 +1312,16 @@
 <li>Legacy manifest with only durationMs: the table renders the fallback elapsed and - start/end without crashing.</li>
 <li>formatStatus called with no manifest: the existing No batch running guidance is unchanged.</li>
 </ul>
-<h2>Architecture &amp; stack</h2>
+<h2 id="architecture-stack-6">Architecture &amp; stack</h2>
 <ul>
 <li>Current stack choice: Node.js &gt;=22.20.0 &lt;23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.</li>
 <li>Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.</li>
 </ul>
-<h2>Features / behavior</h2>
+<h2 id="features-behavior-6">Features / behavior</h2>
 <ul>
 <li>In scope: manifest fields for queue start/end and per-item start/end; stamping at delegation and terminal transitions; formatStatus timing lines and columns; the human duration formatter; sdw-batch status output tests; and docs (skills/sdw-batch/SKILL.md, skills/sdw-batch/references/batch_protocol.md, FEATURES.md, plus the generated site island when skill copy changes).</li>
 </ul>
-<h2>Configuration</h2>
+<h2 id="configuration-6">Configuration</h2>
 <ul>
 <li>AC8: The system shall document retro.followUp and the follow-up stage in the batch skill, the batch protocol, the retro protocol, and the config specification.</li>
 <li>AC1: When a batch item completes and its run recorded state.retro.reportJson, the batch shall read the candidates and record retroFollowUp in the manifest with the candidate count, the severity breakdown, and the report path.</li>
@@ -1115,36 +1329,36 @@
 <li>Ordering keys: delegation choice keys on recorded run-state status first (completed reconciles without re-execution; paused/in_progress resume; failed re-delegates), then on the locked state.mode; step statuses are progress records within a mode, never mode selectors. Ties/stale values: a stale step status from a prior mode decision must not override the lock.</li>
 <li>Producers: createManifest writes manifest startedAt/endedAt and the null item fields; executeQueue delegation writes item.startedAt on the first stamp; terminal reconciliation writes item.endedAt in the completion branch, finishFailure, and the already_implemented skip; the terminal manifest write sets manifest.endedAt for completed and completed_with_errors. resumeBatch writes only the manifest status and preserves every timing field. No other skill writes the batch manifest; sdw-run writes only run state.</li>
 </ul>
-<h2>Interfaces</h2>
+<h2 id="interfaces-6">Interfaces</h2>
 <ul>
 <li>Consumers: formatStatus 
... [diff truncated at 120000 bytes]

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

## Split-judge completion for a truncated diff (diffTruncated)
- When `diffTruncated` is true, this prompt may be one of several disjoint criterion subsets: if you were dispatched as a supplementary fresh-context judge, judge only the criteria and the subset diff supplied to you.
- State in `notes` that this is a split-judge subset, and judge each criterion supplied to you exactly once from the diff supplied to you.
- Do not merge subset verdicts yourself and do not judge any criterion outside your subset diff: merging is host work (the host merges disjoint subset verdicts mechanically before `score submit`), not judge work.
- No criterion may be host-judged: judge only what is visible in the diff supplied to you, and say so in `notes` when the diff is truncated.
- The written `step-5-judge.diff.txt` is capped at 120000 bytes: subset diffs are carved from the uncapped full diff only (the `step-5-judge-uncapped.diff.txt` emitted beside it at Step 5 when truncated, otherwise regenerated with `git diff <baseCommit>`), never from the capped judge diff.
- Each supplementary dispatch prompt restates the verdict output contract (one entry per supplied criterion, non-empty evidence, `qualitativeFindings`, and the subset note in `notes`) and the criticity rubric above; the subset criteria and subset diff files carry criteria and hunks only.

## Step 4 Test Gate (reuse unavailable)
- Gate reuse unavailable: fingerprint-mismatch.
- The Step 4 test gate cannot be reused for this tree (fingerprint-mismatch). Run the required tests yourself; do not treat any prior gate result as a pass for this tree.
