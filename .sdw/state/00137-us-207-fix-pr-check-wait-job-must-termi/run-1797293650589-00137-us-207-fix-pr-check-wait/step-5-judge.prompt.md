# Conformance judge — 00137-us-207-fix-pr-check-wait-job-must-termi

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (5)
- AC1: The system shall map the `gh pr checks --json` bucket values `pass`, `fail`, `pending`, `skipping`, and `cancel` explicitly in terminal-state detection.
- AC2: If a check rollup projection is empty or malformed, then the wait shall fail with a clear error after a bounded number of retries instead of waiting indefinitely.
- AC3: When a wait fails on an unparseable or empty rollup, the system shall attach the raw output without suppressing stderr.
- AC4: While waiting in native-watch or bounded-poll mode, the system shall bound attempts and timeout and shall emit segmented progress logging.
- AC5: When the regression test runs against an empty or bucket-missing rollup, the wait shall terminate with a clear error instead of looping.

## Code diff (11 file(s), 112190 byte(s))

### Touched files
- .sdw/specs/00137-us-207-fix-pr-check-wait-job-must-termi.md
- .sdw/specs/constitution.md
- .sdw/specs/constitution/area-general.md
- .sdw/specs/constitution/area-sdw-ship-pr.md
- .sdw/specs/index.specs.md
- docs/constitution.html
- skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
- skills/sdw-spec/scripts/providers/github.cjs
- tests/sdw_scm_check_fallback.test.cjs
- tests/sdw_ship_pr_convergence_checks.test.cjs
- tests/sdw_ship_pr_wait_progress.test.cjs

```diff
diff --git a/.sdw/specs/00137-us-207-fix-pr-check-wait-job-must-termi.md b/.sdw/specs/00137-us-207-fix-pr-check-wait-job-must-termi.md
index 6e926e2..8f31e0d 100644
--- a/.sdw/specs/00137-us-207-fix-pr-check-wait-job-must-termi.md
+++ b/.sdw/specs/00137-us-207-fix-pr-check-wait-job-must-termi.md
@@ -7,10 +7,9 @@ sourceIssue: 207
 sourceRepo: jpolvora/spec-driven-workflow
 sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/207
 type: bugfix
-status: draft
+status: implemented
 specDate: 2026-12-14
 ---
-
 # Specification — fix: PR-check wait job must terminate on empty/malformed check rollup, not loop unbounded
 
 ## Description
diff --git a/.sdw/specs/constitution.md b/.sdw/specs/constitution.md
index 67f5188..d19b54c 100644
--- a/.sdw/specs/constitution.md
+++ b/.sdw/specs/constitution.md
@@ -1,10 +1,10 @@
 # Product Constitution — spec-driven-workflow
 <!-- sdw-constitution:managed -->
-- Updated: 2026-12-15 · Specs folded: 105 · Areas: 15
+- Updated: 2026-12-15 · Specs folded: 106 · Areas: 15
 
 ## Project summary
 
-The product is currently delivered by 105 implemented specification(s) across 15 area(s): sdw-run, sdw-spec, agent-entrypoints, packaging, sdw-security-checks, scm, sdw-ship-pr, review-quality, general, sdw-fixer, sdw-memory, sdw-changelog, sdw-batch, sdw-retro, sdw-project.
+The product is currently delivered by 106 implemented specification(s) across 15 area(s): sdw-run, sdw-spec, agent-entrypoints, packaging, sdw-security-checks, scm, sdw-ship-pr, review-quality, general, sdw-fixer, sdw-memory, sdw-changelog, sdw-batch, sdw-retro, sdw-project.
 
 ## Areas
 
@@ -18,7 +18,7 @@ The product is currently delivered by 105 implemented specification(s) across 15
 | scm | `scm` is the explicit source-control surface: one configured provider drives GitHub or | 5 | [area-scm.md](constitution/area-scm.md) |
 | sdw-ship-pr | `sdw-ship-pr` owns the delivery tail: pre-PR verification gates, branch publishing, | 8 | [area-sdw-ship-pr.md](constitution/area-sdw-ship-pr.md) |
 | review-quality | `review-quality` is `sdw-code-review`, the standalone deep reviewer for committed and | 1 | [area-review-quality.md](constitution/area-review-quality.md) |
-| general | `general` collects cross-cutting execution controls that no single `sdw-*` skill token | 34 | [area-general.md](constitution/area-general.md) |
+| general | `general` collects cross-cutting execution controls that no single `sdw-*` skill token | 35 | [area-general.md](constitution/area-general.md) |
 | sdw-fixer | `sdw-fixer` is the single remediation authority for review, verification, and ship | 1 | [area-sdw-fixer.md](constitution/area-sdw-fixer.md) |
 | sdw-memory | `sdw-memory` is the central product-knowledge wrapper: `query`, `record`, `consolidate`, | 1 | [area-sdw-memory.md](constitution/area-sdw-memory.md) |
 | sdw-changelog | `sdw-changelog` appends delivery records to the project changelog: one prompt, work, and | 1 | [area-sdw-changelog.md](constitution/area-sdw-changelog.md) |
@@ -135,4 +135,5 @@ The product is currently delivered by 105 implemented specification(s) across 15
 | 103 | 00133 | 00133-us-201-harness-auto-detection-add-agy-d | Harness auto-detection: add agy, dsh, muse, grok/Cursor SDK and refresh the adapter matrix | general |
 | 104 | 00142 | 00142-feat-sdw-run-turbo-short-path-skips-dag- | feat(sdw-run): --turbo short path skips DAG, judge, and local code review; PR fix/converge loop retained; sdw-batch turboBatch auto/on/off | sdw-run |
 | 105 | 00138 | 00138-us-208-fix-fail-fast-when-test-and-sdw | fix: fail fast when test and sdw-run gates run under non-pinned Node (22.x required) | sdw-run |
+| 106 | 00137 | 00137-us-207-fix-pr-check-wait-job-must-termi | fix: PR-check wait job must terminate on empty/malformed check rollup, not loop unbounded | general |
 <!-- /sdw-constitution:managed -->
diff --git a/.sdw/specs/constitution/area-general.md b/.sdw/specs/constitution/area-general.md
index f997cbd..8c840c8 100644
--- a/.sdw/specs/constitution/area-general.md
+++ b/.sdw/specs/constitution/area-general.md
@@ -119,4 +119,5 @@ dispatch, and model configuration.
 | 00124 | Add xhigh, max, and default effort options to llmConfig |
 | 00126 | Prefix generated task prompt ids with the spec number (e.g. 00124-task-1-impl) |
 | 00133 | Harness auto-detection: add agy, dsh, muse, grok/Cursor SDK and refresh the adapter matrix |
+| 00137 | fix: PR-check wait job must terminate on empty/malformed check rollup, not loop unbounded |
 <!-- /sdw-constitution:managed -->
diff --git a/.sdw/specs/constitution/area-sdw-ship-pr.md b/.sdw/specs/constitution/area-sdw-ship-pr.md
index 0459003..7493338 100644
--- a/.sdw/specs/constitution/area-sdw-ship-pr.md
+++ b/.sdw/specs/constitution/area-sdw-ship-pr.md
@@ -43,6 +43,11 @@ handoff.
   fallback, and Gitea is not a supported provider.
 - Convergence waits emit segmented progress logging in both native-watch and
   poll modes, so healthy long waits never look like hangs (00132).
+- PR-check waits map the `gh pr checks --json` buckets (`pass`, `fail`,
+  `pending`, `skipping`, `cancel`) explicitly, and an empty or malformed
+  (bucket-missing) rollup fails loudly after bounded retries with the raw
+  output and stderr attached, in native-watch, bounded-poll, and merge-settle
+  modes, instead of looping as pending (00137).
 <!-- /sdw-constitution:agent-state -->
 
 ## Delivered features
diff --git a/.sdw/specs/index.specs.md b/.sdw/specs/index.specs.md
index 4f95418..0f2c51a 100644
--- a/.sdw/specs/index.specs.md
+++ b/.sdw/specs/index.specs.md
@@ -134,7 +134,7 @@ Central repository index tracking specification lifecycle states, metadata, and
 | 00134 | 00134-us-200-feat-reconstructable-constitutio | feat: reconstructable constitution — detailed current-state bundle + experimental reverse-specs generated only from constitution | pending | medium | github | 2026-12-14 | PASS | - |
 | 00135 | 00135-us-200-reverse-specs-from-constitution-only | feat: experimental reverse-specs generated only from constitution | pending | medium | github | 2026-12-14 | PASS | - |
 | 00136 | 00136-us-206-feat-sdw-memory-sdw-rules-query | feat(sdw-memory, sdw-rules): query constitution and execution history to enrich spec authoring and task/fix loops | pending | medium | github | 2026-12-14 | PASS | - |
-| 00137 | 00137-us-207-fix-pr-check-wait-job-must-termi | fix: PR-check wait job must terminate on empty/malformed check rollup, not loop unbounded | pending | medium | github | 2026-12-14 | PASS | - |
+| 00137 | 00137-us-207-fix-pr-check-wait-job-must-termi | fix: PR-check wait job must terminate on empty/malformed check rollup, not loop unbounded | completed | medium | github | 2026-12-14 | PASS | - |
 | 00138 | 00138-us-208-fix-fail-fast-when-test-and-sdw | fix: fail fast when test and sdw-run gates run under non-pinned Node (22.x required) | completed | medium | github | 2026-12-14 | PASS | - |
 | 00139 | 00139-us-209-fix-sdw-spec-import-stop-duplica | fix(sdw-spec import): stop duplicating body AC section and fix closed-lexicon noun classification | pending | medium | github | 2026-12-14 | PASS | - |
 | 00140 | 00140-us-210-chore-verify-and-remove-stale-me | chore: verify and remove stale memo traps already fixed (batch, DAG, spec-index, gh, delivery) | pending | medium | github | 2026-12-14 | PASS | - |
diff --git a/docs/constitution.html b/docs/constitution.html
index bf26eb6..3f627f4 100644
--- a/docs/constitution.html
+++ b/docs/constitution.html
@@ -17,19 +17,19 @@
 <p><a href="./index.html">Back to main page</a></p>
 <h1>Product Constitution — spec-driven-workflow</h1>
 <ul>
-<li>Updated: 2026-12-15 · Specs folded: 105 · Areas: 15</li>
+<li>Updated: 2026-12-15 · Specs folded: 106 · Areas: 15</li>
 </ul>
 <h2>Project summary</h2>
-<p>The product is currently delivered by 105 implemented specification(s) across 15 area(s): sdw-run, sdw-spec, agent-entrypoints, packaging, sdw-security-checks, scm, sdw-ship-pr, review-quality, general, sdw-fixer, sdw-memory, sdw-changelog, sdw-batch, sdw-retro, sdw-project.</p>
+<p>The product is currently delivered by 106 implemented specification(s) across 15 area(s): sdw-run, sdw-spec, agent-entrypoints, packaging, sdw-security-checks, scm, sdw-ship-pr, review-quality, general, sdw-fixer, sdw-memory, sdw-changelog, sdw-batch, sdw-retro, sdw-project.</p>
 <h2>Areas</h2>
 <table>
 <thead><tr><th>Area</th><th>Summary</th><th>Specs</th><th>Details</th></tr></thead>
-<tbody><tr><td>sdw-run</td><td>sdw-run executes exactly one specification through an eight-step, state-backed</td><td>24</td><td>area-sdw-run.md</td></tr><tr><td>sdw-spec</td><td>sdw-spec owns the specification lifecycle: authoring, validation, registry</td><td>5</td><td>area-sdw-spec.md</td></tr><tr><td>agent-entrypoints</td><td>agent-entrypoints is the always-loaded front door of SDW: sdw-router routes each</td><td>2</td><td>area-agent-entrypoints.md</td></tr><tr><td>packaging</td><td>packaging keeps SDW distributable as plain Markdown and Node.js files, installable</td><td>2</td><td>area-packaging.md</td></tr><tr><td>sdw-security-checks</td><td>sdw-security-checks is a deterministic, standard-library-only pre-commit scanner for</td><td>1</td><td>area-sdw-security-checks.md</td></tr><tr><td>scm</td><td>scm is the explicit source-control surface: one configured provider drives GitHub or</td><td>5</td><td>area-scm.md</td></tr><tr><td>sdw-ship-pr</td><td>sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing,</td><td>8</td><td>area-sdw-ship-pr.md</td></tr><tr><td>review-quality</td><td>review-quality is sdw-code-review, the standalone deep reviewer for committed and</td><td>1</td><td>area-review-quality.md</td></tr><tr><td>general</td><td>general collects cross-cutting execution controls that no single sdw-* skill token</td><td>34</td><td>area-general.md</td></tr><tr><td>sdw-fixer</td><td>sdw-fixer is the single remediation authority for review, verification, and ship</td><td>1</td><td>area-sdw-fixer.md</td></tr><tr><td>sdw-memory</td><td>sdw-memory is the central product-knowledge wrapper: query, record, consolidate,</td><td>1</td><td>area-sdw-memory.md</td></tr><tr><td>sdw-changelog</td><td>sdw-changelog appends delivery records to the project changelog: one prompt, work, and</td><td>1</td><td>area-sdw-changelog.md</td></tr><tr><td>sdw-batch</td><td>sdw-batch coordinates a queue of specifications by delegating each item to sdw-run</td><td>5</td><td>area-sdw-batch.md</td></tr><tr><td>sdw-retro</td><td>sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic</td><td>13</td><td>area-sdw-retro.md</td></tr><tr><td>sdw-project</td><td>sdw-project maintains the optional Product Constitution: a mutable, always-current</td><td>2</td><td>area-sdw-project.md</td></tr></tbody>
+<tbody><tr><td>sdw-run</td><td>sdw-run executes exactly one specification through an eight-step, state-backed</td><td>24</td><td>area-sdw-run.md</td></tr><tr><td>sdw-spec</td><td>sdw-spec owns the specification lifecycle: authoring, validation, registry</td><td>5</td><td>area-sdw-spec.md</td></tr><tr><td>agent-entrypoints</td><td>agent-entrypoints is the always-loaded front door of SDW: sdw-router routes each</td><td>2</td><td>area-agent-entrypoints.md</td></tr><tr><td>packaging</td><td>packaging keeps SDW distributable as plain Markdown and Node.js files, installable</td><td>2</td><td>area-packaging.md</td></tr><tr><td>sdw-security-checks</td><td>sdw-security-checks is a deterministic, standard-library-only pre-commit scanner for</td><td>1</td><td>area-sdw-security-checks.md</td></tr><tr><td>scm</td><td>scm is the explicit source-control surface: one configured provider drives GitHub or</td><td>5</td><td>area-scm.md</td></tr><tr><td>sdw-ship-pr</td><td>sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing,</td><td>8</td><td>area-sdw-ship-pr.md</td></tr><tr><td>review-quality</td><td>review-quality is sdw-code-review, the standalone deep reviewer for committed and</td><td>1</td><td>area-review-quality.md</td></tr><tr><td>general</td><td>general collects cross-cutting execution controls that no single sdw-* skill token</td><td>35</td><td>area-general.md</td></tr><tr><td>sdw-fixer</td><td>sdw-fixer is the single remediation authority for review, verification, and ship</td><td>1</td><td>area-sdw-fixer.md</td></tr><tr><td>sdw-memory</td><td>sdw-memory is the central product-knowledge wrapper: query, record, consolidate,</td><td>1</td><td>area-sdw-memory.md</td></tr><tr><td>sdw-changelog</td><td>sdw-changelog appends delivery records to the project changelog: one prompt, work, and</td><td>1</td><td>area-sdw-changelog.md</td></tr><tr><td>sdw-batch</td><td>sdw-batch coordinates a queue of specifications by delegating each item to sdw-run</td><td>5</td><td>area-sdw-batch.md</td></tr><tr><td>sdw-retro</td><td>sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic</td><td>13</td><td>area-sdw-retro.md</td></tr><tr><td>sdw-project</td><td>sdw-project maintains the optional Product Constitution: a mutable, always-current</td><td>2</td><td>area-sdw-project.md</td></tr></tbody>
 </table>
 <h2>Implemented specs</h2>
 <table>
 <thead><tr><th>Order</th><th>Prefix</th><th>Slug</th><th>Title</th><th>Area</th></tr></thead>
-<tbody><tr><td>1</td><td>00001</td><td>00001-sdw-implement-initial-version</td><td>SDW Implement Orchestrator Skill</td><td>sdw-run</td></tr><tr><td>2</td><td>00002</td><td>00002-sdw-spec-management</td><td>SDW Spec Management Skill</td><td>sdw-spec</td></tr><tr><td>3</td><td>00003</td><td>00003-sdw-router-skill</td><td>SDW Router Autoload Skill</td><td>agent-entrypoints</td></tr><tr><td>4</td><td>00004</td><td>00004-rename-sdw-implement-to-sdw-orch</td><td>Rename sdw-implement to sdw-orch (sdw-orchestrator)</td><td>sdw-run</td></tr><tr><td>5</td><td>00005</td><td>00005-sdw-orch-multi-spec-batch</td><td>SDW Orchestrator Multi-Spec Batch Execution</td><td>sdw-run</td></tr><tr><td>6</td><td>00006</td><td>00006-packaging-installer-updater</td><td>Packaging, Distribution, and Vercel Skills Compatibility</td><td>packaging</td></tr><tr><td>7</td><td>00008</td><td>00008-sdw-rules-skill</td><td>SDW Rules Shared Skill — Simplicity, Scope Enclosure, and Anti-Overengineering</td><td>agent-entrypoints</td></tr><tr><td>8</td><td>00009</td><td>00009-sdw-security-checks</td><td>SDW Security Checks Skill — Configurable Pre-Commit Secrets &amp; Leak Gate</td><td>sdw-security-checks</td></tr><tr><td>9</td><td>00010</td><td>00010-sdw-orch-branch-worktree-strategy</td><td>SDW Orchestrator Branch &amp; Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees</td><td>sdw-run</td></tr><tr><td>10</td><td>00011</td><td>00011-github-actions-integration</td><td>GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution</td><td>scm</td></tr><tr><td>11</td><td>00012</td><td>00012-scm-provider-selection</td><td>SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable</td><td>scm</td></tr><tr><td>12</td><td>00013</td><td>00013-sdw-orch-refinement-and-pre-pr-gates</td><td>SDW Orchestrator Refinement Step &amp; Pre-PR Verification Gates</td><td>sdw-run</td></tr><tr><td>13</td><td>00014</td><td>00014-sdw-orch-step-artifacts-persistence</td><td>SDW Orchestrator Step Artifacts Persistence</td><td>sdw-run</td></tr><tr><td>14</td><td>00015</td><td>00015-sdw-orch-implementation-execution</td><td>SDW Orchestrator Implementation Execution Contract &amp; Evidence Gate</td><td>sdw-run</td></tr><tr><td>15</td><td>00024</td><td>00024-sdw-ship-pr</td><td>SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence</td><td>sdw-ship-pr</td></tr><tr><td>16</td><td>00025</td><td>00025-sdw-code-review-skill</td><td>SDW Code Review Skill — Deep Working Directory Code Review, Actionable Fix Planning, and Orchestrator Delegation</td><td>review-quality</td></tr><tr><td>17</td><td>00026</td><td>00026-ensure-hybrid-mode-compatiblity</td><td>Ensure Hybrid Mode Compatibility — Global and Local Skills Resolution</td><td>packaging</td></tr><tr><td>18</td><td>00027</td><td>00027-llm-judge-conformance-scoring</td><td>LLM-Judge Conformance Scoring</td><td>general</td></tr><tr><td>19</td><td>00028</td><td>00028-sdw-orch-sequential-subagent-implementation</td><td>SDW Orchestrator Sequential Subagent Implementation Dispatch</td><td>sdw-run</td></tr><tr><td>20</td><td>00029</td><td>00029-sdw-orch-sandboxed-execution</td><td>SDW Orchestrator Sandboxed Execution and Plan-Only Dry Run</td><td>sdw-run</td></tr><tr><td>21</td><td>00032</td><td>00032-sdw-fixer-skill</td><td>SDW Fixer Skill — Shared Findings Intake, Context-Aware Remediation, and Result Reporting</td><td>sdw-fixer</td></tr><tr><td>22</td><td>00034</td><td>00034-sdw-memory-skill</td><td>SDW Memory Skill — Central Knowledge Wrapper with Pluggable Store Backends</td><td>sdw-memory</td></tr><tr><td>23</td><td>00036</td><td>00036-sdw-changelog-delivery-records</td><td>SDW Changelog Delivery Records</td><td>sdw-changelog</td></tr><tr><td>24</td><td>00037</td><td>00037-sdw-run-retrospective-candidates</td><td>SDW Run Retrospective Candidates</td><td>sdw-run</td></tr><tr><td>25</td><td>00038</td><td>00038-sdw-spec-drift-repair</td><td>SDW Spec Drift Repair</td><td>sdw-spec</td></tr><tr><td>26</td><td>00039</td><td>00039-sdw-batch-skill</td><td>SDW Batch Skill — Multi-Spec Queue Delegating to Single sdw-orch Runs</td><td>sdw-batch</td></tr><tr><td>27</td><td>00040</td><td>00040-sdw-branching-strategy</td><td>SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync</td><td>general</td></tr><tr><td>28</td><td>00041</td><td>00041-us-20-versioned-spec-files-for-creation</td><td>Versioned spec files for creation, editing, and drift repair</td><td>general</td></tr><tr><td>29</td><td>00042</td><td>00042-us-18-reduce-repeated-full-test-suite-r</td><td>Reduce repeated full test suite runs during task implementation</td><td>general</td></tr><tr><td>30</td><td>00044</td><td>00044-us-16-add-gitattributes-and-per-task-sa</td><td>Add .gitattributes and per-task save in sdw-orch DAG</td><td>sdw-run</td></tr><tr><td>31</td><td>00045</td><td>00045-sdw-retro-auto-run</td><td>Automatic Retrospective After Delivery and Operational-Slip Detection</td><td>sdw-retro</td></tr><tr><td>32</td><td>00046</td><td>00046-sdw-batch-retro-followup</td><td>Unattended Batch Retro Follow-Up — Queued Specs From Retrospective Candidates</td><td>sdw-batch</td></tr><tr><td>33</td><td>00047</td><td>00047-sdw-retro-session-discovery</td><td>Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives</td><td>sdw-retro</td></tr><tr><td>34</td><td>00048</td><td>00048-sdw-retro-signal-precision</td><td>Transcript Signal Precision — Command Shape and Repeated Invocation Matching</td><td>sdw-retro</td></tr><tr><td>35</td><td>00049</td><td>00049-sdw-retro-agnostic-discovery</td><td>Agent-Agnostic Transcript Discovery — Environment Facts and Bounded Search</td><td>sdw-retro</td></tr><tr><td>36</td><td>00050</td><td>00050-sdw-ship-pr-native-pre-pr-enforcement-ga</td><td>sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations</td><td>sdw-ship-pr</td></tr><tr><td>37</td><td>00051</td><td>00051-issue-linkage-imported-scm-issues-close-</td><td>issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id</td><td>scm</td></tr><tr><td>38</td><td>00059</td><td>00059-sdw-ship-pr-review-thread-fidelity</td><td>SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer Input</td><td>sdw-ship-pr</td></tr><tr><td>39</td><td>00063</td><td>00063-orchestrator-checkpoint-commits-must-ver</td><td>Orchestrator checkpoint commits must verify the run branch</td><td>general</td></tr><tr><td>40</td><td>00069</td><td>00069-dag-planning-must-not-invent-target-files</td><td>DAG planning must not invent target files</td><td>general</td></tr><tr><td>41</td><td>00070</td><td>00070-rename-sdw-orch-to-sdw-run</td><td>Rename the sdw-orch skill to sdw-run</td><td>sdw-run</td></tr><tr><td>42</td><td>00071</td><td>00071-us-81-sdw-run-sync-spec-state-in-the-de</td><td>sdw-run: sync spec state in the delivery commit, then ship/converge/merge autonomously on success</td><td>sdw-run</td></tr><tr><td>43</td><td>00072</td><td>00072-specification-priority-ordering-validate</td><td>Specification priority ordering: validated priority frontmatter, registry column, and deterministic list ordering</td><td>general</td></tr><tr><td>44</td><td>00073</td><td>00073-test-implementation-agent-segregation</td><td>Test and Implementation Agent Segregation in Orchestrator Dispatch</td><td>general</td></tr><tr><td>45</td><td>00074</td><td>00074-enable-testing-features-config-flag</td><td>Configurable Testing Features Toggle to Enable or Disable Test Generation, Execution, and Subagent Segregation</td><td>general</td></tr><tr><td>46</td><td>00075</td><td>00075-fresh-context-subagent-judge</td><td>Fresh-Context Subagent Judge for Qualitative Conformance and Code Quality Evaluation</td><td>general</td></tr><tr><td>47</td><td>00076</td><td>00076-fresh-context-subagent-code-review-fix-loop</td><td>Fresh-Context Subagent Code Review and Local Autonomous Fix Loop</td><td>general</td></tr><tr><td>48</td><td>00077</td><td>00077-sdw-spec-bugfix-type-and-router-intent</td><td>Bugfix Specification Type and Router Intent Support</td><td>sdw-spec</td></tr><tr><td>49</td><td>00078</td><td>00078-sdw-harness-adapters-and-agent-agnostic-dispatch</td><td>SDW Harness Adapters and Agent-Agnostic Subagent Dispatch</td><td>general</td></tr><tr><td>50</td><td>00079</td><td>00079-sdw-retro-autonomous-candidate-generation-and-pipeline-learning</td><td>SDW Retro Autonomous Candidate Generation and Pipeline Execution Learning</td><td>sdw-retro</td></tr><tr><td>51</td><td>00080</td><td>00080-us-97-always-carry-the-scm-closing-refe</td><td>Always carry the SCM closing reference for specs imported from a provider (incl. cross-repo items)</td><td>scm</td></tr><tr><td>52</td><td>00081</td><td>00081-us-99-sdw-run-reviewer-prompt-does-not</td><td>sdw-run: reviewer prompt does not enumerate allowed finding severities; review submit rejects nitpick</td><td>sdw-run</td></tr><tr><td>53</td><td>00082</td><td>00082-us-100-sdw-spec-index-specs-md-round-tr</td><td>sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes)</td><td>sdw-spec</td></tr><tr><td>54</td><td>00083</td><td>00083-us-101-sdw-run-task-prompt-evidence-sch</td><td>sdw-run: task prompt Evidence Schema omits required tests[] entry shape (name/status), causing first-pass task finish rejections</td><td>sdw-run</td></tr><tr><td>55</td><td>00084</td><td>00084-us-102-sdw-run-dag-target-files-omit-sp</td><td>sdw-run: DAG target files omit spec-named production files and documentation files required by doc ACs</td><td>sdw-run</td></tr><tr><td>56</td><td>00085</td><td>00085-us-105-feat-llm-model-configuration-per</td><td>feat: llm model configuration per agent role (llmConfig)</td><td>general</td></tr><tr><td>57</td><td>00086</td><td>00086-skill-evals</td><td>Skill Evals — Per-Skill Evaluation Cases and Validation Gate</td><td>general</td></tr><tr><td>58</td><td>00087</td><td>00087-repair-skill-eval-gate</td><td>Repair Skill-Eval Gate and Eval Content Defects</td><td>general</td></tr><tr><td>59</td><td>00088</td><td>00088-llm-model-canonical-validation</td><td>LLM Model Canonical-Name Validation</td><td>general</td></tr><tr><td>60</td><td>00089</td><td>00089-us-114-feat-product-constitution-option</td><td>feat: product constitution — optional auto-maintained current-state document (sdw-project skill)</td><td>sdw-project</td></tr><tr><td>61</td><td>00090</td><td>00090-fix-sdw-project-constitution-coarse-feat</td><td>fix: sdw-project constitution coarse feature areas and agent-synthesized current state</td><td>sdw-project</td></tr><tr><td>62</td><td>00091</td><td>00091-feat-add-dsh-deepseek-harness-as-an-auto</td><td>feat: add dsh harness adapter and refresh official CLI dispatch parameters</td><td>general</td></tr><tr><td>63</td><td>00092</td><td>00092-sdw-static-site-github-pages</td><td>SDW static presentation site (GitHub Pages) mirroring workflow-skills</td><td>scm</td></tr><tr><td>64</td><td>00093</td><td>00093-sdw-run-sandbox-promote</td><td>SDW Run Sandbox Promote: Apply a Successful Sandboxed Run to the Real Workspace</td><td>sdw-run</td></tr><tr><td>65</td><td>00094</td><td>00094-fix-sdw-run-dispatch-envelopes-hide-reso</td><td>fix: sdw-run dispatch envelopes hide resolved llmConfig model/effort and sandbox follow-up commands omit --root</td><td>sdw-run</td></tr><tr><td>66</td><td>00095</td><td>00095-fix-sdw-batch-to-await-pull-request-conv</td><td>fix: sdw-batch shall await pull-request convergence and merge before starting the next queued spec</td><td>sdw-batch</td></tr><tr><td>67</td><td>00096</td><td>00096-us-106-fix-ship-convergence-fails-on-ol</td><td>fix: ship convergence fails on older gh without pr checks --json support</td><td>general</td></tr><tr><td>68</td><td>00097</td><td>00097-us-47-00030-sdw-complexity-gated-dag-pl</td><td>[00030] SDW Complexity-Gated DAG Planning with Split Advisory and Parallelizable Flag</td><td>general</td></tr><tr><td>69</td><td>00098</td><td>00098-us-48-brainstorm-multi-agent-parallel-f</td><td>Brainstorm: multi-agent parallel features via sandboxes plus a coordinator merge to develop</td><td>general</td></tr><tr><td>70</td><td>00099</td><td>00099-us-129-sdw-ship-pr-convergence-declares</td><td>sdw-ship-pr convergence declares success before CI checks finish</td><td>sdw-ship-pr</td></tr><tr><td>71</td><td>00100</td><td>00100-us-130-sdw-run-step-8-cannot-forward-ac</td><td>sdw-run Step 8 cannot forward --ack-prepare (prePrDiscovery=block uncompletable via sdw-run)</td><td>sdw-run</td></tr><tr><td>72</td><td>00101</td><td>00101-us-131-run-state-status-stays-failed-af</td><td>Run state status stays failed after successful direct ship and merge</td><td>general</td></tr><tr><td>73</td><td>00102</td><td>00102-us-132-review-fix-fence-rejects-regress</td><td>Review-fix fence rejects regression test files omitted from fixer envelope</td><td>general</td></tr><tr><td>74</td><td>00103</td><td>00103-us-133-fixer-brief-omits-verification-p</td><td>Fixer brief omits verification.passed evidence schema required by fix-finish</td><td>general</td></tr><tr><td>75</td><td>00104</td><td>00104-us-134-constitution-area-inference-misa</td><td>Constitution area inference misassigns specs by incidental title keywords</td><td>general</td></tr><tr><td>76</td><td>00105</td><td>00105-us-141-improve-spec-brief-quality-so-im</td><td>Improve spec/brief quality so implementation passes review in 1-2 rounds: invariant-rich specs, implementer sweep, adversarial tests, fixer re-audit</td><td>general</td></tr><tr><td>77</td><td>00106</td><td>00106-us-142-raise-default-conformance-gate-s</td><td>Raise default conformance gate scoreMin from 8 to 9 (config schema/defaults, code fallbacks, README, website, docs)</td><td>general</td></tr><tr><td>78</td><td>00107</td><td>00107-us-145-retro-retro-001-sdw-batch-resume</td><td>Retro RETRO-001: sdw-batch resume must reconcile paused run before already-implemented registry skip</td><td>sdw-batch</td></tr><tr><td>79</td><td>00108</td><td>00108-us-146-retro-retro-002-sdw-ship-pr-merg</td><td>Retro RETRO-002: sdw-ship-pr merge must wait for required checks to settle (auto-merge semantics)</td><td>sdw-ship-pr</td></tr><tr><td>80</td><td>00109</td><td>00109-us-147-retro-retro-003-close-verified-d</td><td>Retro RETRO-003: close verified-delivered tracker issues on integration-branch merge</td><td>sdw-retro</td></tr><tr><td>81</td><td>00110</td><td>00110-us-148-retro-retro-004-host-agents-md-a</td><td>Retro RETRO-004: host AGENTS.md add website/docs sync and island regeneration rule (host-only, no product skill change)</td><td>sdw-retro</td></tr><tr><td>82</td><td>00111</td><td>00111-us-149-retro-retro-005-document-review</td><td>Retro RETRO-005: document review-loop exhaustion recovery (--review-max-iterations resume) in run/batch protocols</td><td>sdw-retro</td></tr><tr><td>83</td><td>00112</td><td>00112-us-151-after-promoting-a-sandboxed-run</td><td>After promoting a sandboxed run, ask developer whether to remove the promoted sandbox files</td><td>general</td></tr><tr><td>84</td><td>00113</td><td>00113-us-153-sdw-batch-guarantee-next-run-rel</td><td>sdw-batch: guarantee next run reloads harness changed by previous spec (harness-change notice + reload record)</td><td>sdw-batch</td></tr><tr><td>85</td><td>00114</td><td>00114-us-154-website-dedicated-page-rendering</td><td>Website: dedicated page rendering the current constitution, linked from the main page</td><td>general</td></tr><tr><td>86</td><td>00116</td><td>00116-us-157-fault-injection-gate-prove-tests</td><td>Fault injection gate: prove tests can fail for the right reason (lean successor to archived spec 00018)</td><td>general</td></tr><tr><td>87</td><td>00117</td><td>00117-us-160-config-option-autocleanupfeature</td><td>Config option autoCleanUpFeatureBranchesAfterMergedPR: delete feature branches after merged PR + sync, never protected branches</td><td>general</td></tr><tr><td>88</td><td>00118</td><td>00118-us-162-review-loop-proactive-same-class</td><td>Review loop: proactive same-class sweep in fixer prompts + defect-class hint in reviewer prompts (prompt/protocol only)</td><td>general</td></tr><tr><td>89</td><td>00119</td><td>00119-us-170-retro-retro-101-formalize-split</td><td>Retro RETRO-101: formalize split-judge completion for truncated Step 5 diffs</td><td>sdw-retro</td></tr><tr><td>90</td><td>00120</td><td>00120-us-171-retro-retro-102-sdw-run-resume-m</td><td>Retro RETRO-102: sdw-run resume must re-drive ship convergence/merge for review_pending runs</td><td>sdw-run</td></tr><tr><td>91</td><td>00121</td><td>00121-us-172-retro-retro-103-update-pr-descri</td><td>Retro RETRO-103: update PR descriptions via REST pulls endpoint (GraphQL Projects deprecation)</td><td>sdw-retro</td></tr><tr><td>92</td><td>00122</td><td>00122-us-173-retro-retro-104-pin-worker-envir</td><td>Retro RETRO-104: pin worker environment determinism (Node 22, clean NODE_TEST_CONTEXT, memo PATH) in dispatch prompts</td><td>sdw-retro</td></tr><tr><td>93</td><td>00123</td><td>00123-us-174-retro-retro-105-allow-no-change</td><td>Retro RETRO-105: allow no-change task completion in task finish for already-satisfied tasks</td><td>sdw-retro</td></tr><tr><td>94</td><td>00124</td><td>00124-us-179-llmconfig-xhigh-max-default-effort</td><td>Add xhigh, max, and default effort options to llmConfig</td><td>general</td></tr><tr><td>95</td><td>00125</td><td>00125-us-182-ship-pr-resolution-llm-model-attribution</td><td>sdw-ship-pr resolution comments show &#39;LLM model: sdw-ship-pr&#39; instead of acting agent canonical model</td><td>sdw-ship-pr</td></tr><tr><td>96</td><td>00126</td><td>00126-us-185-task-prompt-spec-prefix-id</td><td>Prefix generated task prompt ids with the spec number (e.g. 00124-task-1-impl)</td><td>general</td></tr><tr><td>97</td><td>00127</td><td>00127-us-188-analysis-sdw-run-token-load-per</td><td>Analysis: sdw-run token load per dispatch and safe line-count reduction (v0.11.0 baseline)</td><td>sdw-run</td></tr><tr><td>98</td><td>00128</td><td>00128-sdw-ship-pr-native-check-watch-never-ass</td><td>sdw-ship-pr native check watch never associates Actions runs on gh without pr checks --json and can block unbounded on a queued run</td><td>sdw-ship-pr</td></tr><tr><td>99</td><td>00129</td><td>00129-us-193-sdw-retro-session-transcript-fin</td><td>sdw-retro: session transcript finder misses the current OpenCode session (roots exclude the opencode data directory)</td><td>sdw-retro</td></tr><tr><td>100</td><td>00130</td><td>00130-us-195-sdw-run-prompt-hash-pins-embed-c</td><td>sdw-run prompt hash pins embed checkout-absolute paths and fail on other machines</td><td>sdw-run</td></tr><tr><td>101</td><td>00131</td><td>00131-us-194-sdw-spec-import-synthesized-acce</td><td>sdw-spec import: synthesized acceptance criteria are malformed EARS from checklist text</td><td>sdw-spec</td></tr><tr><td>102</td><td>00132</td><td>00132-us-197-sdw-ship-pr-convergence-waits-lo</td><td>sdw-ship-pr: convergence waits log no progress, so healthy native-watch and poll waits look like hangs</td><td>sdw-ship-pr</td></tr><tr><td>103</td><td>00133</td><td>00133-us-201-harness-auto-detection-add-agy-d</td><td>Harness auto-detection: add agy, dsh, muse, grok/Cursor SDK and refresh the adapter matrix</td><td>general</td></tr><tr><td>104</td><td>00142</td><td>00142-feat-sdw-run-turbo-short-path-skips-dag-</td><td>feat(sdw-run): --turbo short path skips DAG, judge, and local code review; PR fix/converge loop retained; sdw-batch turboBatch auto/on/off</td><td>sdw-run</td></tr><tr><td>105</td><td>00138</td><td>00138-us-208-fix-fail-fast-when-test-and-sdw</td><td>fix: fail fast when test and sdw-run gates run under non-pinned Node (22.x required)</td><td>sdw-run</td></tr></tbody>
+<tbody><tr><td>1</td><td>00001</td><td>00001-sdw-implement-initial-version</td><td>SDW Implement Orchestrator Skill</td><td>sdw-run</td></tr><tr><td>2</td><td>00002</td><td>00002-sdw-spec-management</td><td>SDW Spec Management Skill</td><td>sdw-spec</td></tr><tr><td>3</td><td>00003</td><td>00003-sdw-router-skill</td><td>SDW Router Autoload Skill</td><td>agent-entrypoints</td></tr><tr><td>4</td><td>00004</td><td>00004-rename-sdw-implement-to-sdw-orch</td><td>Rename sdw-implement to sdw-orch (sdw-orchestrator)</td><td>sdw-run</td></tr><tr><td>5</td><td>00005</td><td>00005-sdw-orch-multi-spec-batch</td><td>SDW Orchestrator Multi-Spec Batch Execution</td><td>sdw-run</td></tr><tr><td>6</td><td>00006</td><td>00006-packaging-installer-updater</td><td>Packaging, Distribution, and Vercel Skills Compatibility</td><td>packaging</td></tr><tr><td>7</td><td>00008</td><td>00008-sdw-rules-skill</td><td>SDW Rules Shared Skill — Simplicity, Scope Enclosure, and Anti-Overengineering</td><td>agent-entrypoints</td></tr><tr><td>8</td><td>00009</td><td>00009-sdw-security-checks</td><td>SDW Security Checks Skill — Configurable Pre-Commit Secrets &amp; Leak Gate</td><td>sdw-security-checks</td></tr><tr><td>9</td><td>00010</td><td>00010-sdw-orch-branch-worktree-strategy</td><td>SDW Orchestrator Branch &amp; Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees</td><td>sdw-run</td></tr><tr><td>10</td><td>00011</td><td>00011-github-actions-integration</td><td>GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution</td><td>scm</td></tr><tr><td>11</td><td>00012</td><td>00012-scm-provider-selection</td><td>SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable</td><td>scm</td></tr><tr><td>12</td><td>00013</td><td>00013-sdw-orch-refinement-and-pre-pr-gates</td><td>SDW Orchestrator Refinement Step &amp; Pre-PR Verification Gates</td><td>sdw-run</td></tr><tr><td>13</td><td>00014</td><td>00014-sdw-orch-step-artifacts-persistence</td><td>SDW Orchestrator Step Artifacts Persistence</td><td>sdw-run</td></tr><tr><td>14</td><td>00015</td><td>00015-sdw-orch-implementation-execution</td><td>SDW Orchestrator Implementation Execution Contract &amp; Evidence Gate</td><td>sdw-run</td></tr><tr><td>15</td><td>00024</td><td>00024-sdw-ship-pr</td><td>SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence</td><td>sdw-ship-pr</td></tr><tr><td>16</td><td>00025</td><td>00025-sdw-code-review-skill</td><td>SDW Code Review Skill — Deep Working Directory Code Review, Actionable Fix Planning, and Orchestrator Delegation</td><td>review-quality</td></tr><tr><td>17</td><td>00026</td><td>00026-ensure-hybrid-mode-compatiblity</td><td>Ensure Hybrid Mode Compatibility — Global and Local Skills Resolution</td><td>packaging</td></tr><tr><td>18</td><td>00027</td><td>00027-llm-judge-conformance-scoring</td><td>LLM-Judge Conformance Scoring</td><td>general</td></tr><tr><td>19</td><td>00028</td><td>00028-sdw-orch-sequential-subagent-implementation</td><td>SDW Orchestrator Sequential Subagent Implementation Dispatch</td><td>sdw-run</td></tr><tr><td>20</td><td>00029</td><td>00029-sdw-orch-sandboxed-execution</td><td>SDW Orchestrator Sandboxed Execution and Plan-Only Dry Run</td><td>sdw-run</td></tr><tr><td>21</td><td>00032</td><td>00032-sdw-fixer-skill</td><td>SDW Fixer Skill — Shared Findings Intake, Context-Aware Remediation, and Result Reporting</td><td>sdw-fixer</td></tr><tr><td>22</td><td>00034</td><td>00034-sdw-memory-skill</td><td>SDW Memory Skill — Central Knowledge Wrapper with Pluggable Store Backends</td><td>sdw-memory</td></tr><tr><td>23</td><td>00036</td><td>00036-sdw-changelog-delivery-records</td><td>SDW Changelog Delivery Records</td><td>sdw-changelog</td></tr><tr><td>24</td><td>00037</td><td>00037-sdw-run-retrospective-candidates</td><td>SDW Run Retrospective Candidates</td><td>sdw-run</td></tr><tr><td>25</td><td>00038</td><td>00038-sdw-spec-drift-repair</td><td>SDW Spec Drift Repair</td><td>sdw-spec</td></tr><tr><td>26</td><td>00039</td><td>00039-sdw-batch-skill</td><td>SDW Batch Skill — Multi-Spec Queue Delegating to Single sdw-orch Runs</td><td>sdw-batch</td></tr><tr><td>27</td><td>00040</td><td>00040-sdw-branching-strategy</td><td>SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync</td><td>general</td></tr><tr><td>28</td><td>00041</td><td>00041-us-20-versioned-spec-files-for-creation</td><td>Versioned spec files for creation, editing, and drift repair</td><td>general</td></tr><tr><td>29</td><td>00042</td><td>00042-us-18-reduce-repeated-full-test-suite-r</td><td>Reduce repeated full test suite runs during task implementation</td><td>general</td></tr><tr><td>30</td><td>00044</td><td>00044-us-16-add-gitattributes-and-per-task-sa</td><td>Add .gitattributes and per-task save in sdw-orch DAG</td><td>sdw-run</td></tr><tr><td>31</td><td>00045</td><td>00045-sdw-retro-auto-run</td><td>Automatic Retrospective After Delivery and Operational-Slip Detection</td><td>sdw-retro</td></tr><tr><td>32</td><td>00046</td><td>00046-sdw-batch-retro-followup</td><td>Unattended Batch Retro Follow-Up — Queued Specs From Retrospective Candidates</td><td>sdw-batch</td></tr><tr><td>33</td><td>00047</td><td>00047-sdw-retro-session-discovery</td><td>Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives</td><td>sdw-retro</td></tr><tr><td>34</td><td>00048</td><td>00048-sdw-retro-signal-precision</td><td>Transcript Signal Precision — Command Shape and Repeated Invocation Matching</td><td>sdw-retro</td></tr><tr><td>35</td><td>00049</td><td>00049-sdw-retro-agnostic-discovery</td><td>Agent-Agnostic Transcript Discovery — Environment Facts and Bounded Search</td><td>sdw-retro</td></tr><tr><td>36</td><td>00050</td><td>00050-sdw-ship-pr-native-pre-pr-enforcement-ga</td><td>sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations</td><td>sdw-ship-pr</td></tr><tr><td>37</td><td>00051</td><td>00051-issue-linkage-imported-scm-issues-close-</td><td>issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id</td><td>scm</td></tr><tr><td>38</td><td>00059</td><td>00059-sdw-ship-pr-review-thread-fidelity</td><td>SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer Input</td><td>sdw-ship-pr</td></tr><tr><td>39</td><td>00063</td><td>00063-orchestrator-checkpoint-commits-must-ver</td><td>Orchestrator checkpoint commits must verify the run branch</td><td>general</td></tr><tr><td>40</td><td>00069</td><td>00069-dag-planning-must-not-invent-target-files</td><td>DAG planning must not invent target files</td><td>general</td></tr><tr><td>41</td><td>00070</td><td>00070-rename-sdw-orch-to-sdw-run</td><td>Rename the sdw-orch skill to sdw-run</td><td>sdw-run</td></tr><tr><td>42</td><td>00071</td><td>00071-us-81-sdw-run-sync-spec-state-in-the-de</td><td>sdw-run: sync spec state in the delivery commit, then ship/converge/merge autonomously on success</td><td>sdw-run</td></tr><tr><td>43</td><td>00072</td><td>00072-specification-priority-ordering-validate</td><td>Specification priority ordering: validated priority frontmatter, registry column, and deterministic list ordering</td><td>general</td></tr><tr><td>44</td><td>00073</td><td>00073-test-implementation-agent-segregation</td><td>Test and Implementation Agent Segregation in Orchestrator Dispatch</td><td>general</td></tr><tr><td>45</td><td>00074</td><td>00074-enable-testing-features-config-flag</td><td>Configurable Testing Features Toggle to Enable or Disable Test Generation, Execution, and Subagent Segregation</td><td>general</td></tr><tr><td>46</td><td>00075</td><td>00075-fresh-context-subagent-judge</td><td>Fresh-Context Subagent Judge for Qualitative Conformance and Code Quality Evaluation</td><td>general</td></tr><tr><td>47</td><td>00076</td><td>00076-fresh-context-subagent-code-review-fix-loop</td><td>Fresh-Context Subagent Code Review and Local Autonomous Fix Loop</td><td>general</td></tr><tr><td>48</td><td>00077</td><td>00077-sdw-spec-bugfix-type-and-router-intent</td><td>Bugfix Specification Type and Router Intent Support</td><td>sdw-spec</td></tr><tr><td>49</td><td>00078</td><td>00078-sdw-harness-adapters-and-agent-agnostic-dispatch</td><td>SDW Harness Adapters and Agent-Agnostic Subagent Dispatch</td><td>general</td></tr><tr><td>50</td><td>00079</td><td>00079-sdw-retro-autonomous-candidate-generation-and-pipeline-learning</td><td>SDW Retro Autonomous Candidate Generation and Pipeline Execution Learning</td><td>sdw-retro</td></tr><tr><td>51</td><td>00080</td><td>00080-us-97-always-carry-the-scm-closing-refe</td><td>Always carry the SCM closing reference for specs imported from a provider (incl. cross-repo items)</td><td>scm</td></tr><tr><td>52</td><td>00081</td><td>00081-us-99-sdw-run-reviewer-prompt-does-not</td><td>sdw-run: reviewer prompt does not enumerate allowed finding severities; review submit rejects nitpick</td><td>sdw-run</td></tr><tr><td>53</td><td>00082</td><td>00082-us-100-sdw-spec-index-specs-md-round-tr</td><td>sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes)</td><td>sdw-spec</td></tr><tr><td>54</td><td>00083</td><td>00083-us-101-sdw-run-task-prompt-evidence-sch</td><td>sdw-run: task prompt Evidence Schema omits required tests[] entry shape (name/status), causing first-pass task finish rejections</td><td>sdw-run</td></tr><tr><td>55</td><td>00084</td><td>00084-us-102-sdw-run-dag-target-files-omit-sp</td><td>sdw-run: DAG target files omit spec-named production files and documentation files required by doc ACs</td><td>sdw-run</td></tr><tr><td>56</td><td>00085</td><td>00085-us-105-feat-llm-model-configuration-per</td><td>feat: llm model configuration per agent role (llmConfig)</td><td>general</td></tr><tr><td>57</td><td>00086</td><td>00086-skill-evals</td><td>Skill Evals — Per-Skill Evaluation Cases and Validation Gate</td><td>general</td></tr><tr><td>58</td><td>00087</td><td>00087-repair-skill-eval-gate</td><td>Repair Skill-Eval Gate and Eval Content Defects</td><td>general</td></tr><tr><td>59</td><td>00088</td><td>00088-llm-model-canonical-validation</td><td>LLM Model Canonical-Name Validation</td><td>general</td></tr><tr><td>60</td><td>00089</td><td>00089-us-114-feat-product-constitution-option</td><td>feat: product constitution — optional auto-maintained current-state document (sdw-project skill)</td><td>sdw-project</td></tr><tr><td>61</td><td>00090</td><td>00090-fix-sdw-project-constitution-coarse-feat</td><td>fix: sdw-project constitution coarse feature areas and agent-synthesized current state</td><td>sdw-project</td></tr><tr><td>62</td><td>00091</td><td>00091-feat-add-dsh-deepseek-harness-as-an-auto</td><td>feat: add dsh harness adapter and refresh official CLI dispatch parameters</td><td>general</td></tr><tr><td>63</td><td>00092</td><td>00092-sdw-static-site-github-pages</td><td>SDW static presentation site (GitHub Pages) mirroring workflow-skills</td><td>scm</td></tr><tr><td>64</td><td>00093</td><td>00093-sdw-run-sandbox-promote</td><td>SDW Run Sandbox Promote: Apply a Successful Sandboxed Run to the Real Workspace</td><td>sdw-run</td></tr><tr><td>65</td><td>00094</td><td>00094-fix-sdw-run-dispatch-envelopes-hide-reso</td><td>fix: sdw-run dispatch envelopes hide resolved llmConfig model/effort and sandbox follow-up commands omit --root</td><td>sdw-run</td></tr><tr><td>66</td><td>00095</td><td>00095-fix-sdw-batch-to-await-pull-request-conv</td><td>fix: sdw-batch shall await pull-request convergence and merge before starting the next queued spec</td><td>sdw-batch</td></tr><tr><td>67</td><td>00096</td><td>00096-us-106-fix-ship-convergence-fails-on-ol</td><td>fix: ship convergence fails on older gh without pr checks --json support</td><td>general</td></tr><tr><td>68</td><td>00097</td><td>00097-us-47-00030-sdw-complexity-gated-dag-pl</td><td>[00030] SDW Complexity-Gated DAG Planning with Split Advisory and Parallelizable Flag</td><td>general</td></tr><tr><td>69</td><td>00098</td><td>00098-us-48-brainstorm-multi-agent-parallel-f</td><td>Brainstorm: multi-agent parallel features via sandboxes plus a coordinator merge to develop</td><td>general</td></tr><tr><td>70</td><td>00099</td><td>00099-us-129-sdw-ship-pr-convergence-declares</td><td>sdw-ship-pr convergence declares success before CI checks finish</td><td>sdw-ship-pr</td></tr><tr><td>71</td><td>00100</td><td>00100-us-130-sdw-run-step-8-cannot-forward-ac</td><td>sdw-run Step 8 cannot forward --ack-prepare (prePrDiscovery=block uncompletable via sdw-run)</td><td>sdw-run</td></tr><tr><td>72</td><td>00101</td><td>00101-us-131-run-state-status-stays-failed-af</td><td>Run state status stays failed after successful direct ship and merge</td><td>general</td></tr><tr><td>73</td><td>00102</td><td>00102-us-132-review-fix-fence-rejects-regress</td><td>Review-fix fence rejects regression test files omitted from fixer envelope</td><td>general</td></tr><tr><td>74</td><td>00103</td><td>00103-us-133-fixer-brief-omits-verification-p</td><td>Fixer brief omits verification.passed evidence schema required by fix-finish</td><td>general</td></tr><tr><td>75</td><td>00104</td><td>00104-us-134-constitution-area-inference-misa</td><td>Constitution area inference misassigns specs by incidental title keywords</td><td>general</td></tr><tr><td>76</td><td>00105</td><td>00105-us-141-improve-spec-brief-quality-so-im</td><td>Improve spec/brief quality so implementation passes review in 1-2 rounds: invariant-rich specs, implementer sweep, adversarial tests, fixer re-audit</td><td>general</td></tr><tr><td>77</td><td>00106</td><td>00106-us-142-raise-default-conformance-gate-s</td><td>Raise default conformance gate scoreMin from 8 to 9 (config schema/defaults, code fallbacks, README, website, docs)</td><td>general</td></tr><tr><td>78</td><td>00107</td><td>00107-us-145-retro-retro-001-sdw-batch-resume</td><td>Retro RETRO-001: sdw-batch resume must reconcile paused run before already-implemented registry skip</td><td>sdw-batch</td></tr><tr><td>79</td><td>00108</td><td>00108-us-146-retro-retro-002-sdw-ship-pr-merg</td><td>Retro RETRO-002: sdw-ship-pr merge must wait for required checks to settle (auto-merge semantics)</td><td>sdw-ship-pr</td></tr><tr><td>80</td><td>00109</td><td>00109-us-147-retro-retro-003-close-verified-d</td><td>Retro RETRO-003: close verified-delivered tracker issues on integration-branch merge</td><td>sdw-retro</td></tr><tr><td>81</td><td>00110</td><td>00110-us-148-retro-retro-004-host-agents-md-a</td><td>Retro RETRO-004: host AGENTS.md add website/docs sync and island regeneration rule (host-only, no product skill change)</td><td>sdw-retro</td></tr><tr><td>82</td><td>00111</td><td>00111-us-149-retro-retro-005-document-review</td><td>Retro RETRO-005: document review-loop exhaustion recovery (--review-max-iterations resume) in run/batch protocols</td><td>sdw-retro</td></tr><tr><td>83</td><td>00112</td><td>00112-us-151-after-promoting-a-sandboxed-run</td><td>After promoting a sandboxed run, ask developer whether to remove the promoted sandbox files</td><td>general</td></tr><tr><td>84</td><td>00113</td><td>00113-us-153-sdw-batch-guarantee-next-run-rel</td><td>sdw-batch: guarantee next run reloads harness changed by previous spec (harness-change notice + reload record)</td><td>sdw-batch</td></tr><tr><td>85</td><td>00114</td><td>00114-us-154-website-dedicated-page-rendering</td><td>Website: dedicated page rendering the current constitution, linked from the main page</td><td>general</td></tr><tr><td>86</td><td>00116</td><td>00116-us-157-fault-injection-gate-prove-tests</td><td>Fault injection gate: prove tests can fail for the right reason (lean successor to archived spec 00018)</td><td>general</td></tr><tr><td>87</td><td>00117</td><td>00117-us-160-config-option-autocleanupfeature</td><td>Config option autoCleanUpFeatureBranchesAfterMergedPR: delete feature branches after merged PR + sync, never protected branches</td><td>general</td></tr><tr><td>88</td><td>00118</td><td>00118-us-162-review-loop-proactive-same-class</td><td>Review loop: proactive same-class sweep in fixer prompts + defect-class hint in reviewer prompts (prompt/protocol only)</td><td>general</td></tr><tr><td>89</td><td>00119</td><td>00119-us-170-retro-retro-101-formalize-split</td><td>Retro RETRO-101: formalize split-judge completion for truncated Step 5 diffs</td><td>sdw-retro</td></tr><tr><td>90</td><td>00120</td><td>00120-us-171-retro-retro-102-sdw-run-resume-m</td><td>Retro RETRO-102: sdw-run resume must re-drive ship convergence/merge for review_pending runs</td><td>sdw-run</td></tr><tr><td>91</td><td>00121</td><td>00121-us-172-retro-retro-103-update-pr-descri</td><td>Retro RETRO-103: update PR descriptions via REST pulls endpoint (GraphQL Projects deprecation)</td><td>sdw-retro</td></tr><tr><td>92</td><td>00122</td><td>00122-us-173-retro-retro-104-pin-worker-envir</td><td>Retro RETRO-104: pin worker environment determinism (Node 22, clean NODE_TEST_CONTEXT, memo PATH) in dispatch prompts</td><td>sdw-retro</td></tr><tr><td>93</td><td>00123</td><td>00123-us-174-retro-retro-105-allow-no-change</td><td>Retro RETRO-105: allow no-change task completion in task finish for already-satisfied tasks</td><td>sdw-retro</td></tr><tr><td>94</td><td>00124</td><td>00124-us-179-llmconfig-xhigh-max-default-effort</td><td>Add xhigh, max, and default effort options to llmConfig</td><td>general</td></tr><tr><td>95</td><td>00125</td><td>00125-us-182-ship-pr-resolution-llm-model-attribution</td><td>sdw-ship-pr resolution comments show &#39;LLM model: sdw-ship-pr&#39; instead of acting agent canonical model</td><td>sdw-ship-pr</td></tr><tr><td>96</td><td>00126</td><td>00126-us-185-task-prompt-spec-prefix-id</td><td>Prefix generated task prompt ids with the spec number (e.g. 00124-task-1-impl)</td><td>general</td></tr><tr><td>97</td><td>00127</td><td>00127-us-188-analysis-sdw-run-token-load-per</td><td>Analysis: sdw-run token load per dispatch and safe line-count reduction (v0.11.0 baseline)</td><td>sdw-run</td></tr><tr><td>98</td><td>00128</td><td>00128-sdw-ship-pr-native-check-watch-never-ass</td><td>sdw-ship-pr native check watch never associates Actions runs on gh without pr checks --json and can block unbounded on a queued run</td><td>sdw-ship-pr</td></tr><tr><td>99</td><td>00129</td><td>00129-us-193-sdw-retro-session-transcript-fin</td><td>sdw-retro: session transcript finder misses the current OpenCode session (roots exclude the opencode data directory)</td><td>sdw-retro</td></tr><tr><td>100</td><td>00130</td><td>00130-us-195-sdw-run-prompt-hash-pins-embed-c</td><td>sdw-run prompt hash pins embed checkout-absolute paths and fail on other machines</td><td>sdw-run</td></tr><tr><td>101</td><td>00131</td><td>00131-us-194-sdw-spec-import-synthesized-acce</td><td>sdw-spec import: synthesized acceptance criteria are malformed EARS from checklist text</td><td>sdw-spec</td></tr><tr><td>102</td><td>00132</td><td>00132-us-197-sdw-ship-pr-convergence-waits-lo</td><td>sdw-ship-pr: convergence waits log no progress, so healthy native-watch and poll waits look like hangs</td><td>sdw-ship-pr</td></tr><tr><td>103</td><td>00133</td><td>00133-us-201-harness-auto-detection-add-agy-d</td><td>Harness auto-detection: add agy, dsh, muse, grok/Cursor SDK and refresh the adapter matrix</td><td>general</td></tr><tr><td>104</td><td>00142</td><td>00142-feat-sdw-run-turbo-short-path-skips-dag-</td><td>feat(sdw-run): --turbo short path skips DAG, judge, and local code review; PR fix/converge loop retained; sdw-batch turboBatch auto/on/off</td><td>sdw-run</td></tr><tr><td>105</td><td>00138</td><td>00138-us-208-fix-fail-fast-when-test-and-sdw</td><td>fix: fail fast when test and sdw-run gates run under non-pinned Node (22.x required)</td><td>sdw-run</td></tr><tr><td>106</td><td>00137</td><td>00137-us-207-fix-pr-check-wait-job-must-termi</td><td>fix: PR-check wait job must terminate on empty/malformed check rollup, not loop unbounded</td><td>general</td></tr></tbody>
 </table>
 <h1>Area — agent-entrypoints</h1>
 <h2>Current state</h2>
@@ -82,7 +82,7 @@
 <h2>Delivered features</h2>
 <table>
 <thead><tr><th>Prefix</th><th>Feature</th></tr></thead>
-<tbody><tr><td>00027</td><td>LLM-Judge Conformance Scoring</td></tr><tr><td>00040</td><td>SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync</td></tr><tr><td>00041</td><td>Versioned spec files for creation, editing, and drift repair</td></tr><tr><td>00042</td><td>Reduce repeated full test suite runs during task implementation</td></tr><tr><td>00063</td><td>Orchestrator checkpoint commits must verify the run branch</td></tr><tr><td>00069</td><td>DAG planning must not invent target files</td></tr><tr><td>00072</td><td>Specification priority ordering: validated priority frontmatter, registry column, and deterministic list ordering</td></tr><tr><td>00073</td><td>Test and Implementation Agent Segregation in Orchestrator Dispatch</td></tr><tr><td>00074</td><td>Configurable Testing Features Toggle to Enable or Disable Test Generation, Execution, and Subagent Segregation</td></tr><tr><td>00075</td><td>Fresh-Context Subagent Judge for Qualitative Conformance and Code Quality Evaluation</td></tr><tr><td>00076</td><td>Fresh-Context Subagent Code Review and Local Autonomous Fix Loop</td></tr><tr><td>00078</td><td>SDW Harness Adapters and Agent-Agnostic Subagent Dispatch</td></tr><tr><td>00085</td><td>feat: llm model configuration per agent role (llmConfig)</td></tr><tr><td>00086</td><td>Skill Evals — Per-Skill Evaluation Cases and Validation Gate</td></tr><tr><td>00087</td><td>Repair Skill-Eval Gate and Eval Content Defects</td></tr><tr><td>00088</td><td>LLM Model Canonical-Name Validation</td></tr><tr><td>00091</td><td>feat: add dsh harness adapter and refresh official CLI dispatch parameters</td></tr><tr><td>00096</td><td>fix: ship convergence fails on older gh without pr checks --json support</td></tr><tr><td>00097</td><td>[00030] SDW Complexity-Gated DAG Planning with Split Advisory and Parallelizable Flag</td></tr><tr><td>00098</td><td>Brainstorm: multi-agent parallel features via sandboxes plus a coordinator merge to develop</td></tr><tr><td>00101</td><td>Run state status stays failed after successful direct ship and merge</td></tr><tr><td>00102</td><td>Review-fix fence rejects regression test files omitted from fixer envelope</td></tr><tr><td>00103</td><td>Fixer brief omits verification.passed evidence schema required by fix-finish</td></tr><tr><td>00104</td><td>Constitution area inference misassigns specs by incidental title keywords</td></tr><tr><td>00105</td><td>Improve spec/brief quality so implementation passes review in 1-2 rounds: invariant-rich specs, implementer sweep, adversarial tests, fixer re-audit</td></tr><tr><td>00106</td><td>Raise default conformance gate scoreMin from 8 to 9 (config schema/defaults, code fallbacks, README, website, docs)</td></tr><tr><td>00112</td><td>After promoting a sandboxed run, ask developer whether to remove the promoted sandbox files</td></tr><tr><td>00114</td><td>Website: dedicated page rendering the current constitution, linked from the main page</td></tr><tr><td>00116</td><td>Fault injection gate: prove tests can fail for the right reason (lean successor to archived spec 00018)</td></tr><tr><td>00117</td><td>Config option autoCleanUpFeatureBranchesAfterMergedPR: delete feature branches after merged PR + sync, never protected branches</td></tr><tr><td>00118</td><td>Review loop: proactive same-class sweep in fixer prompts + defect-class hint in reviewer prompts (prompt/protocol only)</td></tr><tr><td>00124</td><td>Add xhigh, max, and default effort options to llmConfig</td></tr><tr><td>00126</td><td>Prefix generated task prompt ids with the spec number (e.g. 00124-task-1-impl)</td></tr><tr><td>00133</td><td>Harness auto-detection: add agy, dsh, muse, grok/Cursor SDK and refresh the adapter matrix</td></tr></tbody>
+<tbody><tr><td>00027</td><td>LLM-Judge Conformance Scoring</td></tr><tr><td>00040</td><td>SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync</td></tr><tr><td>00041</td><td>Versioned spec files for creation, editing, and drift repair</td></tr><tr><td>00042</td><td>Reduce repeated full test suite runs during task implementation</td></tr><tr><td>00063</td><td>Orchestrator checkpoint commits must verify the run branch</td></tr><tr><td>00069</td><td>DAG planning must not invent target files</td></tr><tr><td>00072</td><td>Specification priority ordering: validated priority frontmatter, registry column, and deterministic list ordering</td></tr><tr><td>00073</td><td>Test and Implementation Agent Segregation in Orchestrator Dispatch</td></tr><tr><td>00074</td><td>Configurable Testing Features Toggle to Enable or Disable Test Generation, Execution, and Subagent Segregation</td></tr><tr><td>00075</td><td>Fresh-Context Subagent Judge for Qualitative Conformance and Code Quality Evaluation</td></tr><tr><td>00076</td><td>Fresh-Context Subagent Code Review and Local Autonomous Fix Loop</td></tr><tr><td>00078</td><td>SDW Harness Adapters and Agent-Agnostic Subagent Dispatch</td></tr><tr><td>00085</td><td>feat: llm model configuration per agent role (llmConfig)</td></tr><tr><td>00086</td><td>Skill Evals — Per-Skill Evaluation Cases and Validation Gate</td></tr><tr><td>00087</td><td>Repair Skill-Eval Gate and Eval Content Defects</td></tr><tr><td>00088</td><td>LLM Model Canonical-Name Validation</td></tr><tr><td>00091</td><td>feat: add dsh harness adapter and refresh official CLI dispatch parameters</td></tr><tr><td>00096</td><td>fix: ship convergence fails on older gh without pr checks --json support</td></tr><tr><td>00097</td><td>[00030] SDW Complexity-Gated DAG Planning with Split Advisory and Parallelizable Flag</td></tr><tr><td>00098</td><td>Brainstorm: multi-agent parallel features via sandboxes plus a coordinator merge to develop</td></tr><tr><td>00101</td><td>Run state status stays failed after successful direct ship and merge</td></tr><tr><td>00102</td><td>Review-fix fence rejects regression test files omitted from fixer envelope</td></tr><tr><td>00103</td><td>Fixer brief omits verification.passed evidence schema required by fix-finish</td></tr><tr><td>00104</td><td>Constitution area inference misassigns specs by incidental title keywords</td></tr><tr><td>00105</td><td>Improve spec/brief quality so implementation passes review in 1-2 rounds: invariant-rich specs, implementer sweep, adversarial tests, fixer re-audit</td></tr><tr><td>00106</td><td>Raise default conformance gate scoreMin from 8 to 9 (config schema/defaults, code fallbacks, README, website, docs)</td></tr><tr><td>00112</td><td>After promoting a sandboxed run, ask developer whether to remove the promoted sandbox files</td></tr><tr><td>00114</td><td>Website: dedicated page rendering the current constitution, linked from the main page</td></tr><tr><td>00116</td><td>Fault injection gate: prove tests can fail for the right reason (lean successor to archived spec 00018)</td></tr><tr><td>00117</td><td>Config option autoCleanUpFeatureBranchesAfterMergedPR: delete feature branches after merged PR + sync, never protected branches</td></tr><tr><td>00118</td><td>Review loop: proactive same-class sweep in fixer prompts + defect-class hint in reviewer prompts (prompt/protocol only)</td></tr><tr><td>00124</td><td>Add xhigh, max, and default effort options to llmConfig</td></tr><tr><td>00126</td><td>Prefix generated task prompt ids with the spec number (e.g. 00124-task-1-impl)</td></tr><tr><td>00133</td><td>Harness auto-detection: add agy, dsh, muse, grok/Cursor SDK and refresh the adapter matrix</td></tr><tr><td>00137</td><td>fix: PR-check wait job must terminate on empty/malformed check rollup, not loop unbounded</td></tr></tbody>
 </table>
 <h1>Area — packaging</h1>
 <h2>Current state</h2>
@@ -327,6 +327,7 @@
 <li>Resolution comments attribute the acting agent&#39;s canonical model, resolved through the shared role/envelope resolution; when no identity is detected the footer renders LLM model: unknown - maybe &lt;id&gt; (detected in config.json), never a skill sentinel and never omitted.</li>
 <li>The GitHub native check watch derives Actions runs from the check rollup and bounds every watch with a timeout, falling back to bounded polling when no run watches successfully (00128); Azure DevOps always uses the bounded poll fallback, and Gitea is not a supported provider.</li>
 <li>Convergence waits emit segmented progress logging in both native-watch and poll modes, so healthy long waits never look like hangs (00132).</li>
+<li>PR-check waits map the gh pr checks --json buckets (pass, fail, pending, skipping, cancel) explicitly, and an empty or malformed (bucket-missing) rollup fails loudly after bounded retries with the raw output and stderr attached, in native-watch, bounded-poll, and merge-settle modes, instead of looping as pending (00137).</li>
 </ul>
 <h2>Delivered features</h2>
 <table>
diff --git a/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs b/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
index 20b7d66..65b1005 100644
--- a/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
+++ b/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
@@ -115,6 +115,16 @@ const ISSUE_CLOSING_KEYWORDS = new Map([
 // `Fixes AB#12`, `Resolves #7`, in any letter case.
 const CLOSING_KEYWORD_LINE = /^(Closes|Fixes|Resolves)\s+(?:[^\s#/]+\/[^\s#]+)?\s*(AB)?#\d+\b/i;
 
+// Spec 00137 AC1: the real `gh pr checks --json` bucket values, mapped
+// explicitly in terminal-state detection. `pending` is the only
+// non-terminal bucket; `pass`/`skipping` are terminal passes, `fail` is a
+// terminal failure, and `cancel` is terminal (superseded below, never a pass).
+const GH_CHECK_BUCKETS = new Set(['pass', 'fail', 'pending', 'skipping', 'cancel']);
+const GH_PASS_BUCKETS = new Set(['pass', 'skipping']);
+const GH_FAIL_BUCKETS = new Set(['fail', 'cancel']);
+const GH_PENDING_BUCKETS = new Set(['pending']);
+const GH_TERMINAL_BUCKETS = new Set(['pass', 'fail', 'skipping', 'cancel']);
+
 function parseFrontmatterValue(frontmatter, key) {
   const match = String(frontmatter || '').match(new RegExp(`^${key}:\\s*(.*)$`, 'm'));
   if (!match) return null;
@@ -1673,11 +1683,28 @@ async function runShipPr(options = {}, customExecutor = null) {
     // an unknown/non-terminal state stays pending, never passed.
     const PASSED_CHECK_STATES = new Set(['pass', 'passed', 'success', 'successful', 'succeeded', 'neutral', 'skipped', 'skipping', 'approved', 'notapplicable']);
     const checkClassOf = c => {
-      if (isFailedCheck(c)) return 'failed';
+      if (!c || typeof c !== 'object') return 'pending';
+      const bucket = bucketOf(c);
+      // AC1 explicit gh buckets first: cancel is terminal-superseded,
+      // fail is terminal-failed, pass/skipping are terminal-passed, and
+      // pending (or any non-terminal legacy state) stays pending.
       if (isSupersededCheck(c)) return 'superseded';
-      if (PASSED_CHECK_STATES.has(stateOf(c)) || PASSED_CHECK_STATES.has(bucketOf(c))) return 'passed';
+      if (bucket === 'fail' || FAILED_CHECK_STATES.has(stateOf(c))) return 'failed';
+      if (GH_PASS_BUCKETS.has(bucket) || PASSED_CHECK_STATES.has(stateOf(c)) || PASSED_CHECK_STATES.has(bucket)) return 'passed';
       return 'pending';
     };
+    const isTerminalCheck = c => Boolean(c && typeof c === 'object'
+      && (GH_TERMINAL_BUCKETS.has(bucketOf(c)) || checkClassOf(c) !== 'pending'));
+    // Spec 00137 AC2/AC3: a provider-flagged malformed/empty rollup carries
+    // its raw output and stderr; an empty-but-valid snapshot has no flag.
+    const rollupFailureOf = (status) => {
+      if (!status || typeof status !== 'object') return null;
+      if (status.rollupMalformed) return String(status.rollupError || 'Malformed or empty check rollup');
+      if (status.rollupError) return String(status.rollupError);
+      return null;
+    };
+    const rollupRawOf = (status) => (status && typeof status === 'object' ? String(status.rawOutput || status.raw || '') : '');
+    const rollupStderrOf = (status) => (status && typeof status === 'object' ? String(status.stderr || '') : '');
     const summarizeChecks = (checks) => {
       if (!Array.isArray(checks) || checks.length === 0) return 'no checks reported yet';
       let passed = 0;
@@ -1824,24 +1851,73 @@ async function runShipPr(options = {}, customExecutor = null) {
           if (previous && (previous.detected || !record.detected)) return;
           report.reviewConvergence.checksStart = record;
         };
+        // Spec 00137 AC2/AC5: empty/malformed rollups get a bounded number of
+        // retries (checks-start timeout in awaitChecksToStart, this poll cap
+        // on direct round reads), then the wait terminates with a loud error
+        // carrying the raw output and stderr instead of looping as pending.
+        const MAX_MALFORMED_ROLLUP_POLLS = 3;
+        let rollupFailure = null;
+        let lastRollupError = null;
+        let lastRollupRawOutput = '';
+        let lastRollupStderr = '';
+        let consecutiveMalformedPolls = 0;
+        const setRollupFailure = (message) => {
+          if (!rollupFailure) rollupFailure = message;
+          report.reviewConvergence.rollupError = rollupFailure;
+          report.reviewConvergence.rollupMalformed = true;
+          report.reviewConvergence.rawOutput = lastRollupRawOutput || null;
+          report.reviewConvergence.stderr = lastRollupStderr || null;
+          return rollupFailure;
+        };
+        const noteRollupSnapshot = (status) => {
+          if (status && Array.isArray(status.checks)) lastChecksSnapshot = status.checks;
+          const failure = rollupFailureOf(status);
+          if (failure) {
+            consecutiveMalformedPolls += 1;
+            lastRollupError = failure;
+            lastRollupRawOutput = rollupRawOf(status);
+            lastRollupStderr = rollupStderrOf(status);
+            return failure;
+          }
+          if (status && Array.isArray(status.checks) && status.checks.length > 0) consecutiveMalformedPolls = 0;
+          return null;
+        };
+        const boundedRollupError = (attempts, waitedMs) => setRollupFailure(
+          `Malformed or empty check rollup after ${attempts} poll attempt(s) over ${waitedMs}ms (bounded retries exhausted): ${lastRollupError || 'empty check rollup: no checks reported'}; raw output: ${lastRollupRawOutput || '<empty>'}; stderr: ${lastRollupStderr || '<none>'}`
+        );
         // Spec 00132 progress helpers (sleepWithProgress, summarizeChecks,
         // lastChecksSnapshot) are defined once above Step 3 so the merge
         // settle poll reuses the same sleep.
         const awaitChecksToStart = async () => {
+          if (rollupFailure) return;
           if (dryRun || pollIntervalMs <= 0 || checksStartTimeoutMs <= 0 || !prResult.number) return;
           const startedAt = Date.now();
           let polls = 0;
           while (true) {
             polls += 1;
             let observed = 0;
+            let pollFailure = null;
             try {
               const snapshot = await provider.checkPrStatus(prResult.number);
-              if (snapshot && Array.isArray(snapshot.checks)) lastChecksSnapshot = snapshot.checks;
-              observed = snapshot && Array.isArray(snapshot.checks) ? snapshot.checks.length : 0;
+              pollFailure = noteRollupSnapshot(snapshot);
+              observed = !pollFailure && snapshot && Array.isArray(snapshot.checks) ? snapshot.checks.length : 0;
+              if (!pollFailure && observed === 0 && snapshot) {
+                lastRollupRawOutput = rollupRawOf(snapshot);
+                lastRollupStderr = rollupStderrOf(snapshot);
+              }
             } catch (e) {
+              // AC3: a thrown rollup poll keeps its raw output and stderr.
               observed = 0;
+              pollFailure = String((e && e.message) || e);
+              consecutiveMalformedPolls += 1;
+              lastRollupError = pollFailure;
+              lastRollupRawOutput = String((e && e.rawOutput) || '');
+              lastRollupStderr = String((e && e.stderr) || (e && e.message) || '');
             }
             const waitedMs = Date.now() - startedAt;
+            // Segmented progress per bounded poll attempt (00132 shape):
+            // attempt count, elapsed time, and the current check summary.
+            log(`[sdw-ship-pr] Waiting for checks to start: elapsed ${waitedMs}ms; attempt ${polls}; ${pollFailure ? 'malformed/empty check rollup' : summarizeChecks(lastChecksSnapshot)} (checks-start timeout ${checksStartTimeoutMs}ms).`);
             if (observed > 0) {
               recordChecksStart({ detected: true, waitedMs, polls });
               if (waitedMs >= 1000) {
@@ -1851,7 +1927,12 @@ async function runShipPr(options = {}, customExecutor = null) {
             }
             if (waitedMs + checksStartIntervalMs > checksStartTimeoutMs) {
               recordChecksStart({ detected: false, waitedMs, polls });
-              warn(`[sdw-ship-pr] No check run started within ${checksStartTimeoutMs}ms; continuing with ${nativeWatch ? 'the native check watch' : 'the poll interval'}.`);
+              // AC2/AC5: an empty or malformed rollup on every bounded poll
+              // terminates the wait with this loud error (raw output and
+              // stderr attached) instead of handing off to an unbounded
+              // native/poll loop that can never see a terminal bucket.
+              const message = boundedRollupError(polls, waitedMs);
+              warn(`[sdw-ship-pr] ${message}`);
               return;
             }
             await new Promise(r => setTimeout(r, checksStartIntervalMs));
@@ -1859,6 +1940,10 @@ async function runShipPr(options = {}, customExecutor = null) {
         };
         const waitForNextRound = async () => {
           await awaitChecksToStart();
+          // AC2/AC5: the bounded checks-start wait already exhausted its
+          // retries on an empty/malformed rollup; do not enter the native
+          // watch or poll sleep that would loop on the same broken data.
+          if (rollupFailure) return;
           if (nativeWatch && prResult.number) {
             try {
               const seconds = Math.max(1, Math.ceil(pollIntervalMs / 1000) || 10);
@@ -1881,12 +1966,23 @@ async function runShipPr(options = {}, customExecutor = null) {
               const isTimeoutText = (value) => /timed?\s*out|ETIMEDOUT/i.test(String(value || ''));
               const isTimeoutEntry = (entry) => Boolean(entry && !entry.ok && isTimeoutText(entry.reason));
               const isTimeoutError = (err) => Boolean(err && (err.code === 'ETIMEDOUT' || (err.killed && err.signal === 'SIGTERM') || isTimeoutText(err.message) || isTimeoutText(err.code)));
-              const refreshSnapshotAndLog = async () => {
+              const refreshSnapshotAndLog = async (attempts = 1) => {
                 try {
                   const snapshot = await provider.checkPrStatus(prResult.number);
-                  if (snapshot && Array.isArray(snapshot.checks)) lastChecksSnapshot = snapshot.checks;
+                  const failure = noteRollupSnapshot(snapshot);
+                  if (failure) {
+                    // AC2: a malformed rollup after an earlier good poll is
+                    // an error state, never silently resumed as pending.
+                    boundedRollupError(attempts, Date.now() - watchStartedAt);
+                  }
                 } catch (e) {
-                  // Keep the last snapshot; the progress line still logs.
+                  if (e && /malformed or empty/i.test(e.message || '')) {
+                    lastRollupError = e.message;
+                    lastRollupRawOutput = String(e.rawOutput || '');
+                    lastRollupStderr = String(e.stderr || e.message || '');
+                    boundedRollupError(attempts, Date.now() - watchStartedAt);
+                  }
+                  // Otherwise keep the last snapshot; the progress line still logs.
                 }
                 logWatchProgress();
               };
@@ -1898,7 +1994,8 @@ async function runShipPr(options = {}, customExecutor = null) {
                   watchedRaw = await provider.watchPrChecks(prResult.number, { intervalSeconds: seconds, timeoutMs: segmentMs });
                 } catch (segmentErr) {
                   if (isTimeoutError(segmentErr) && segment + 1 < maxSegments) {
-                    await refreshSnapshotAndLog();
+                    await refreshSnapshotAndLog(segment + 1);
+                    if (rollupFailure) break;
                     continue;
                   }
                   throw segmentErr;
@@ -1914,11 +2011,13 @@ async function runShipPr(options = {}, customExecutor = null) {
                   && watched.some(isTimeoutEntry)
                   && watched.every(w => (w && w.ok) || isTimeoutEntry(w));
                 if (segmentTimedOut && segment + 1 < maxSegments) {
-                  await refreshSnapshotAndLog();
+                  await refreshSnapshotAndLog(segment + 1);
+                  if (rollupFailure) break;
                   continue;
                 }
                 break;
               }
+              if (rollupFailure) return;
               if (completed) return;
               // No run was watched successfully (for example every watch
               // failed instantly, or the segmented budget ran out): fall
@@ -1926,6 +2025,15 @@ async function runShipPr(options = {}, customExecutor = null) {
               // instead of burning the iteration budget.
               warn('[sdw-ship-pr] Native check watch reported no successful run watch; falling back to the poll interval.');
             } catch (watchErr) {
+              if (watchErr && (watchErr.rollupMalformed || /malformed or empty/i.test(watchErr.message || ''))) {
+                // AC2/AC3: a malformed rollup terminates the wait loudly with
+                // the raw output and stderr attached, not a poll fallback.
+                lastRollupError = watchErr.message;
+                lastRollupRawOutput = String(watchErr.rawOutput || '');
+                lastRollupStderr = String(watchErr.stderr || watchErr.message || '');
+                warn(`[sdw-ship-pr] ${boundedRollupError(consecutiveMalformedPolls || 1, pollIntervalMs)}`);
+                return;
+              }
               // The watch can end early (no checks registered yet, runner errors).
               // Fall through to the interval fallback so the settle period is kept.
               warn(`[sdw-ship-pr] Native check watch ended (${watchErr.message}); falling back to the poll interval.`);
@@ -1943,6 +2051,7 @@ async function runShipPr(options = {}, customExecutor = null) {
           const settleMs = Math.max(pollIntervalMs, 1000);
           const startedAt = Date.now();
           await waitForNextRound();
+          if (rollupFailure) return;
           const elapsedMs = Date.now() - startedAt;
           if (elapsedMs < settleMs) {
             await sleepWithProgress(settleMs - elapsedMs, startedAt);
@@ -1951,7 +2060,7 @@ async function runShipPr(options = {}, customExecutor = null) {
         const confirmConverged = async () => {
           await waitForConfirmationSettle();
           const confirmedStatus = await provider.checkPrStatus(prResult.number);
-          if (confirmedStatus && Array.isArray(confirmedStatus.checks)) lastChecksSnapshot = confirmedStatus.checks;
+          noteRollupSnapshot(confirmedStatus);
           const confirmedThreads = await provider.listReviewThreads(prResult.number);
           report.reviewConvergence.activeThreads = confirmedThreads.activeCount;
           return {
@@ -1996,6 +2105,7 @@ async function runShipPr(options = {}, customExecutor = null) {
         report.reviewConvergence.supersededChecks = [];
 
         while (round < maxRounds && !converged) {
+          if (rollupFailure) break;
           round++;
           report.reviewConvergence.rounds = round;
           log(`[sdw-ship-pr] Convergence round ${round}/${maxRounds}...`);
@@ -2010,12 +2120,19 @@ async function runShipPr(options = {}, customExecutor = null) {
 
           // Check CI and policies
           let status = await provider.checkPrStatus(prResult.number);
-          if (status && Array.isArray(status.checks)) lastChecksSnapshot = status.checks;
+          const roundRollupFailure = noteRollupSnapshot(status);
+          if (roundRollupFailure) {
+            warn(`[sdw-ship-pr] Malformed or empty check rollup (attempt ${consecutiveMalformedPolls}/${MAX_MALFORMED_ROLLUP_POLLS}): ${roundRollupFailure}; raw output: ${lastRollupRawOutput || '<empty>'}; stderr: ${lastRollupStderr || '<none>'}`);
+            if (consecutiveMalformedPolls >= MAX_MALFORMED_ROLLUP_POLLS) {
+              boundedRollupError(consecutiveMalformedPolls, 0);
+              break;
+            }
+          }
           let reviewThreads = await provider.listReviewThreads(prResult.number);
 
           report.reviewConvergence.activeThreads = reviewThreads.activeCount;
 
-          if (status.allPassed && reviewThreads.activeCount === 0) {
+          if (!roundRollupFailure && status.allPassed && reviewThreads.activeCount === 0) {
             // Spec 00099: an all-pass snapshot can predate a check that is
             // not associated with the PR head yet (a fast check passes while
             // a slower Actions run has not appeared). Confirm stability
@@ -2035,6 +2152,7 @@ async function runShipPr(options = {}, customExecutor = null) {
             warn('[sdw-ship-pr] Confirmation snapshot did not pass (late-associated or non-terminal checks); continuing convergence rounds.');
             status = confirmation.confirmedStatus;
             reviewThreads = confirmation.confirmedThreads;
+            if (rollupFailure) break;
           }
 
           const activeList = reviewThreads.threads.filter(t => !t.isResolved);
@@ -2279,7 +2397,7 @@ async function runShipPr(options = {}, customExecutor = null) {
             // Re-evaluate checks and review threads after the resolution pass. The pre-fix status
             // snapshot is stale once a commit is pushed.
             const updatedStatus = await provider.checkPrStatus(prResult.number);
-            if (updatedStatus && Array.isArray(updatedStatus.checks)) lastChecksSnapshot = updatedStatus.checks;
+            noteRollupSnapshot(updatedStatus);
             const updatedThreads = await provider.listReviewThreads(prResult.number);
             report.reviewConvergence.activeThreads = updatedThreads.activeCount;
             if (updatedStatus.allPassed && updatedThreads.activeCount === 0) {
@@ -2312,8 +2430,19 @@ async function runShipPr(options = {}, customExecutor = null) {
           const residualChecks = Array.isArray(report.reviewConvergence.failingChecks)
             ? report.reviewConvergence.failingChecks.length
             : 0;
-          report.blocking = residualThreads > 0 || residualChecks > 0;
-          if (report.blocking) {
+          // AC2/AC5: a bounded-retry rollup failure (or a malformed rollup
+          // seen when the round bound ended the wait first) is the loud
+          // terminal error, with raw output and stderr preserved.
+          const finalRollupError = rollupFailure
+            || (lastRollupError && consecutiveMalformedPolls > 0
+              ? `Malformed or empty check rollup after ${consecutiveMalformedPolls} poll attempt(s) (bounded retries exhausted): ${lastRollupError}; raw output: ${lastRollupRawOutput || '<empty>'}; stderr: ${lastRollupStderr || '<none>'}`
+              : null);
+          if (finalRollupError) setRollupFailure(finalRollupError);
+          report.blocking = Boolean(finalRollupError) || residualThreads > 0 || residualChecks > 0;
+          if (finalRollupError) {
+            report.error = finalRollupError;
+            log(`[sdw-ship-pr] ${report.error}`);
+          } else if (report.blocking) {
             report.error = `Pull request did not converge: ${residualChecks} failing check(s), ${residualThreads} active thread(s) remain`;
             log(`[sdw-ship-pr] ${report.error}.`);
           } else if (hasActivePr) {
@@ -2386,23 +2515,64 @@ async function runShipPr(options = {}, customExecutor = null) {
           };
           let settled = false;
           const settleStartedAt = Date.now();
+          // Spec 00137 AC2/AC4: the merge settle poll is bounded by the same
+          // retry cap and timeout, emitting segmented progress per poll; a
+          // malformed rollup terminates it loudly and never reaches merge.
+          const MAX_MERGE_MALFORMED_POLLS = 3;
+          let mergeRollupError = null;
+          let mergeMalformedPolls = 0;
+          let mergeLastFailure = null;
+          let mergeLastRaw = '';
+          let mergeLastStderr = '';
           while (true) {
             let status = null;
+            let thrownFailure = null;
             try {
               status = await mergeProvider.checkPrStatus(mergePrNumber);
             } catch (statusErr) {
               status = null;
+              if (statusErr && /malformed or empty/i.test(statusErr.message || '')) {
+                thrownFailure = statusErr.message;
+                mergeLastRaw = String(statusErr.rawOutput || '');
+                mergeLastStderr = String(statusErr.stderr || statusErr.message || '');
+              }
             }
             if (status && Array.isArray(status.checks)) lastChecksSnapshot = status.checks;
-            if (checksTerminal(status)) {
-              settled = true;
-              break;
+            const failure = thrownFailure || rollupFailureOf(status);
+            if (failure) {
+              mergeMalformedPolls += 1;
+              mergeLastFailure = failure;
+              if (!thrownFailure) {
+                mergeLastRaw = rollupRawOf(status);
+                mergeLastStderr = rollupStderrOf(status);
+              }
+              log(`[sdw-ship-pr] Waiting for merge checks: elapsed ${Date.now() - settleStartedAt}ms; attempt ${mergeMalformedPolls}; malformed/empty check rollup (merge settle timeout ${mergeSettleTimeoutMs}ms).`);
+              if (mergeMalformedPolls >= MAX_MERGE_MALFORMED_POLLS) {
+                mergeRollupError = `Malformed or empty check rollup after ${mergeMalformedPolls} poll attempt(s) (bounded retries exhausted): ${mergeLastFailure}; raw output: ${mergeLastRaw || '<empty>'}; stderr: ${mergeLastStderr || '<none>'}`;
+                break;
+              }
+            } else {
+              mergeMalformedPolls = 0;
+              if (checksTerminal(status)) {
+                settled = true;
+                break;
+              }
             }
             if (Date.now() - settleStartedAt + mergePollIntervalMs > mergeSettleTimeoutMs) break;
             await sleepWithProgress(mergePollIntervalMs, settleStartedAt, mergePollIntervalMs, 'Waiting for merge checks');
           }
-          report.merge.settled = settled;
-          if (!settled && !isGitHubProvider) {
+          if (!mergeRollupError && mergeMalformedPolls > 0 && mergeLastFailure) {
+            mergeRollupError = `Malformed or empty check rollup after ${mergeMalformedPolls} poll attempt(s) (bounded retries exhausted): ${mergeLastFailure}; raw output: ${mergeLastRaw || '<empty>'}; stderr: ${mergeLastStderr || '<none>'}`;
+          }
+          report.merge.settled = settled && !mergeRollupError;
+          if (mergeRollupError) {
+            report.merge.attempted = false;
+            report.merge.ok = false;
+            report.merge.status = 'awaiting_merge';
+            report.merge.error = mergeRollupError;
+            report.merge.rollupError = mergeRollupError;
+            warn(`[sdw-ship-pr] Merge for PR #${mergePrNumber} is awaiting_merge: ${mergeRollupError}`);
+          } else if (!settled && !isGitHubProvider) {
             // No auto-merge equivalent to queue behind unsettled checks: never
             // issue a plain complete while required checks are still running.
             report.merge.attempted = false;
@@ -2892,9 +3062,10 @@ if (require.main === module) {
   runnerPromise
     .then(result => {
       const hasActivePr = Boolean(result && result.pullRequest && (result.pullRequest.url || result.pullRequest.number));
-      const ok = options.subcommand === 'check-status'
+      const rollupFailed = Boolean(result && result.reviewConvergence && result.reviewConvergence.rollupError);
+      const ok = (options.subcommand === 'check-status'
         ? Boolean(result && result.allPassed === true)
-        : Boolean(result && (result.success !== false || (hasActivePr && result.shipStatus === 'review_pending')) && result.resolved !== false);
+        : Boolean(result && (result.success !== false || (hasActivePr && result.shipStatus === 'review_pending')) && result.resolved !== false)) && !rollupFailed;
       if (options.subcommand === 'list-threads') {
         // The full-thread report can be large; exit from the write callback so a
         // piped stdout is flushed before the process ends.
@@ -2972,5 +3143,10 @@ module.exports = {
   commitDirtyWorktree,
   collectRunFiles,
   constitutionDeliveryFiles,
-  cmdDirtyPlan
+  cmdDirtyPlan,
+  GH_CHECK_BUCKETS,
+  GH_PASS_BUCKETS,
+  GH_FAIL_BUCKETS,
+  GH_PENDING_BUCKETS,
+  GH_TERMINAL_BUCKETS
 };
diff --git a/skills/sdw-spec/scripts/providers/github.cjs b/skills/sdw-spec/scripts/providers/github.cjs
index ea0aeca..97f0cd1 100644
--- a/skills/sdw-spec/scripts/providers/github.cjs
+++ b/skills/sdw-spec/scripts/providers/github.cjs
@@ -20,6 +20,27 @@ function repoFromIssueUrl(url) {
   return match ? `${match[1]}/${match[2]}` : null;
 }
 
+// Spec 00137 AC1: the real `gh pr checks --json` bucket values, mapped
+// explicitly. `pending` is the only non-terminal bucket; every other bucket
+// is terminal (pass/skipping do not fail, fail/cancel fail).
+const GH_CHECK_BUCKET_CLASS = new Map([
+  ['pass', 'passed'],
+  ['fail', 'failed'],
+  ['pending', 'pending'],
+  ['skipping', 'passed'],
+  ['cancel', 'failed']
+]);
+const GH_TERMINAL_BUCKETS = new Set(['pass', 'fail', 'skipping', 'cancel']);
+// Legacy values synthesized by the statusCheckRollup / plain-text fallbacks
+// (spec 00128) or carried as a state instead of a bucket.
+const GH_KNOWN_CHECK_VALUES = new Set([
+  ...GH_CHECK_BUCKET_CLASS.keys(),
+  'passed', 'success', 'successful', 'succeeded', 'neutral', 'skipped',
+  'approved', 'notapplicable', 'failure', 'failed', 'cancelled',
+  'timed_out', 'action_required', 'startup_failure', 'rejected', 'broken',
+  'in_progress', 'queued', 'waiting', 'running'
+]);
+
 class GitHubProvider extends ScmProvider {
   async fetchWorkItem(itemId, options = {}) {
     if (!itemId || !/^\d+$/.test(String(itemId).trim())) {
@@ -265,11 +286,16 @@ class GitHubProvider extends ScmProvider {
     if (!prIdentifier) {
       throw new Error('prIdentifier is required for GitHub checkPrStatus.');
     }
+    // Spec 00137 AC3: raw stdout/stderr are captured on every path and never
+    // suppressed; a malformed rollup carries both in its error.
+    let rawStdout = '';
+    let rawStderr = '';
     try {
       const cmd = `gh pr checks ${prIdentifier} --json name,state,bucket,link`;
       let stdout = '';
       try {
         stdout = this.executor(cmd);
+        rawStdout = stdout == null ? '' : String(stdout);
       } catch (execErr) {
         // gh pr checks exits with 1 (failing) or 8 (pending), but still emits valid JSON on stdout.
         const output = execErr && execErr.stdout
@@ -279,36 +305,93 @@ class GitHubProvider extends ScmProvider {
           ? (typeof execErr.stderr === 'string' ? execErr.stderr : execErr.stderr.toString('utf8'))
           : '';
         const message = execErr && execErr.message ? String(execErr.message) : '';
+        rawStdout = output;
+        rawStderr = stderr;
         if (output.trim()) {
           stdout = output;
         } else if (/unknown (shorthand )?flag/i.test(stderr) || /unknown (shorthand )?flag/i.test(message)) {
           // Older gh releases lack `pr checks --json`; statusCheckRollup carries the same data.
           const rollup = this.executor(`gh pr view ${prIdentifier} --json statusCheckRollup`);
           const parsed = JSON.parse(rollup || '{}');
+          // CheckRun rows carry `status` (IN_PROGRESS/QUEUED/COMPLETED) plus an
+          // empty `conclusion` while running; StatusContext rows carry `state`.
+          // Map all three onto the gh bucket values so a still-running check is
+          // `pending`, never the synthesized `unknown` the bounded wait rejects.
+          const bucketOf = (c) => {
+            const conclusion = String(c.conclusion || '').trim().toUpperCase();
+            if (conclusion === 'SUCCESS') return 'pass';
+            if (conclusion === 'FAILURE' || conclusion === 'TIMED_OUT' || conclusion === 'STARTUP_FAILURE' || conclusion === 'ACTION_REQUIRED') return 'fail';
+            if (conclusion === 'CANCELLED') return 'cancel';
+            if (conclusion === 'SKIPPED' || conclusion === 'NEUTRAL') return 'skipping';
+            const running = String(c.status || c.state || '').trim().toUpperCase();
+            if (running === 'IN_PROGRESS' || running === 'QUEUED' || running === 'PENDING' || running === 'WAITING' || running === 'EXPECTED') return 'pending';
+            if (running === 'SUCCESS') return 'pass';
+            if (running === 'FAILURE' || running === 'ERROR') return 'fail';
+            if (running === 'COMPLETED') return 'pending';
+            return 'unknown';
+          };
           const mapped = (Array.isArray(parsed.statusCheckRollup) ? parsed.statusCheckRollup : []).map(c => ({
             name: c.name || c.context || 'check',
-            state: c.conclusion || c.state || 'unknown',
-            bucket: c.conclusion || c.state || 'unknown',
+            state: String(c.conclusion || c.state || c.status || 'unknown').toLowerCase(),
+            bucket: bucketOf(c),
             link: c.detailsUrl || c.targetUrl || ''
           }));
           stdout = JSON.stringify(mapped);
+          rawStdout = stdout;
         } else if (/no checks reported/i.test(stderr) || /no checks reported/i.test(message)) {
           // The branch has no check runs yet (for example between a push and workflow scheduling).
           stdout = '[]';
+          rawStdout = stdout;
         } else {
           throw execErr;
         }
       }
+      const rawOutput = stdout == null ? '' : String(stdout);
+      if (!rawStdout) rawStdout = rawOutput;
       let checks = [];
-      try {
-        checks = JSON.parse(stdout || '[]');
-      } catch (parseErr) {
-        const lines = (stdout || '').split('\n').filter(l => l.trim());
-        checks = lines.map(line => {
-          const parts = line.split(/\s+/);
-          return { name: parts[0] || 'check', state: parts[1] || 'unknown', bucket: parts[1] || 'unknown' };
-        });
+      const rollupProblems = [];
+      if (!rawOutput.trim()) {
+        rollupProblems.push('empty check rollup output');
+      } else {
+        try {
+          const parsed = JSON.parse(rawOutput);
+          if (!Array.isArray(parsed)) {
+            rollupProblems.push('check rollup is not a JSON array');
+          } else {
+            checks = parsed;
+          }
+        } catch (parseErr) {
+          // Legacy plain-text fallback (older gh without `--json`): lines of
+          // `<name> <state> ...` whose second token is a known check value.
+          // Anything else is malformed and flagged below with the raw output.
+          const lines = rawOutput.split('\n').filter(l => l.trim());
+          checks = lines.map(line => {
+            const parts = line.trim().split(/\s+/);
+            return { name: parts[0] || 'check', state: parts[1] || 'unknown', bucket: parts[1] || 'unknown' };
+          });
+          if (checks.length === 0 || checks.some(c => !GH_KNOWN_CHECK_VALUES.has(String(c.bucket || '').toLowerCase()))) {
+            rollupProblems.push(`malformed check rollup JSON: ${parseErr.message}`);
+          }
+        }
       }
+      // Spec 00137 AC2/AC5: a bucket-missing or unknown-bucket row (the #205
+      // projection that printed an empty bucket on every poll) is a malformed
+      // rollup, never a pending check to wait on forever. A valid empty array
+      // (`[]`, no checks associated yet) stays a plain empty snapshot; the
+      // caller's bounded checks-start wait owns its retry budget.
+      checks.forEach((c, index) => {
+        if (!c || typeof c !== 'object' || Array.isArray(c)) {
+          rollupProblems.push(`check ${index} is not an object`);
+          return;
+        }
+        const bucket = String(c.bucket || '').trim().toLowerCase();
+        if (!bucket) {
+          rollupProblems.push(`check "${c.name || index}" is missing a bucket value`);
+        } else if (!GH_KNOWN_CHECK_VALUES.has(bucket)) {
+          rollupProblems.push(`check "${c.name || index}" has unknown bucket "${bucket}"`);
+        }
+      });
+      const rollupMalformed = rollupProblems.length > 0;
       const failedStates = new Set([
         'fail',
         'failure',
@@ -333,26 +416,58 @@ class GitHubProvider extends ScmProvider {
         'approved',
         'notapplicable'
       ]);
-      const checkState = c => String(c.state || '').toLowerCase();
-      const checkBucket = c => String(c.bucket || '').toLowerCase();
-      const isFailedCheck = c => failedStates.has(checkState(c)) || failedStates.has(checkBucket(c));
-      const isPassedCheck = c => !isFailedCheck(c) && (passedStates.has(checkState(c)) || passedStates.has(checkBucket(c)));
+      const checkState = c => String(c.state || '').trim().toLowerCase();
+      const checkBucket = c => String(c.bucket || '').trim().toLowerCase();
+      // AC1: a recognized gh bucket decides the class explicitly; legacy
+      // fallback rows without a gh bucket fall back to their state value.
+      const bucketClassOf = c => GH_CHECK_BUCKET_CLASS.get(checkBucket(c)) || null;
+      const isFailedCheck = c => (bucketClassOf(c)
+        ? bucketClassOf(c) === 'failed'
+        : failedStates.has(checkState(c)) || failedStates.has(checkBucket(c)));
+      const isPassedCheck = c => !isFailedCheck(c) && (bucketClassOf(c)
+        ? bucketClassOf(c) === 'passed'
+        : passedStates.has(checkState(c)) || passedStates.has(checkBucket(c)));
 
       // A cancelled check is not a passing check: count it as failed so allPassed cannot become true.
       const failedCount = checks.filter(isFailedCheck).length;
       const passedCount = checks.filter(isPassedCheck).length;
       const pendingCount = checks.length - failedCount - passedCount;
-      const allPassed = checks.length > 0 && pendingCount === 0 && failedCount === 0;
+      const allPassed = !rollupMalformed && checks.length > 0 && pendingCount === 0 && failedCount === 0;
+
+      const rollupError = rollupMalformed
+        ? `Malformed or empty GitHub check rollup: ${rollupProblems.join('; ')}; raw output: ${rawOutput.trim() || '<empty>'}; stderr: ${String(rawStderr || '').trim() || '<none>'}`
+        : null;
 
       return {
         checks,
         allPassed,
         pendingCount,
         failedCount,
-        completed: checks.length > 0 && pendingCount === 0
+        completed: !rollupMalformed && checks.length > 0 && pendingCount === 0,
+        rollupMalformed,
+        rollupError,
+        rawOutput,
+        stderr: rawStderr ? String(rawStderr) : null
       };
     } catch (err) {
-      throw cliFailure('GitHub checkPrStatus', err);
+      const failure = cliFailure('GitHub checkPrStatus', err);
+      const attachedRaw = err && err.stdout
+        ? (typeof err.stdout === 'string' ? err.stdout : err.stdout.toString('utf8'))
+        : rawStdout;
+      const attachedStderr = err && err.stderr
+        ? (typeof err.stderr === 'string' ? err.stderr : err.stderr.toString('utf8'))
+        : rawStderr;
+      failure.rawOutput = attachedRaw || '';
+      failure.stderr = attachedStderr || '';
+      const extras = [];
+      if (attachedRaw && String(attachedRaw).trim() && !failure.message.includes(String(attachedRaw).trim())) {
+        extras.push(`raw output: ${String(attachedRaw).trim()}`);
+      }
+      if (attachedStderr && String(attachedStderr).trim() && !failure.message.includes(String(attachedStderr).trim())) {
+        extras.push(`stderr: ${String(attachedStderr).trim()}`);
+      }
+      if (extras.length > 0) failure.message += `; ${extras.join('; ')}`;
+      throw failure;
     }
   }
 
@@ -388,8 +503,18 @@ class GitHubProvider extends ScmProvider {
     let checks = [];
     try {
       const status = await this.checkPrStatus(prIdentifier);
+      // Spec 00137 AC3: a malformed rollup fails the watch loudly with its
+      // raw output and stderr attached, never as a generic "no run yet".
+      if (status && (status.rollupMalformed || status.rollupError)) {
+        const malformed = new Error(String(status.rollupError || 'Malformed or empty GitHub check rollup'));
+        malformed.rollupMalformed = true;
+        malformed.rawOutput = status.rawOutput || '';
+        malformed.stderr = status.stderr || '';
+        throw malformed;
+      }
       checks = status && Array.isArray(status.checks) ? status.checks : [];
     } catch (e) {
+      if (e && (e.rollupMalformed || /malformed or empty/i.test(e.message || ''))) throw e;
       throw new Error('no Actions run is associated with the pull request checks yet');
     }
     const runIds = [];
@@ -690,4 +815,4 @@ class GitHubProvider extends ScmProvider {
 /**
  * Azure DevOps Provider Implementation
  */
-module.exports = { GitHubProvider };
+module.exports = { GitHubProvider, GH_CHECK_BUCKET_CLASS, GH_TERMINAL_BUCKETS, GH_KNOWN_CHECK_VALUES };
diff --git a/tests/sdw_scm_check_fallback.test.cjs b/tests/sdw_scm_check_fallback.test.cjs
index 7c9decb..5cbb983 100644
--- a/tests/sdw_scm_check_fallback.test.cjs
+++ b/tests/sdw_scm_check_fallback.test.cjs
@@ -35,3 +35,32 @@ test('GitHub checkPrStatus falls back to statusCheckRollup when gh lacks pr chec
   assert.equal(status.allPassed, false);
   assert.equal(status.completed, false);
 });
+
+test('GitHub checkPrStatus maps in-progress CheckRun status to pending, not malformed (00137 delivery regression)', async () => {
+  const provider = createScmProvider('github', {
+    executor: (cmd) => {
+      if (cmd.includes('gh pr checks')) {
+        const err = new Error('unknown flag: --json');
+        err.stderr = 'unknown flag: --json';
+        throw err;
+      }
+      if (cmd.includes('gh pr view')) {
+        return JSON.stringify({
+          statusCheckRollup: [
+            { __typename: 'CheckRun', name: 'review', status: 'IN_PROGRESS', conclusion: '', detailsUrl: 'https://example.test/1' },
+            { __typename: 'CheckRun', name: 'test', status: 'QUEUED', conclusion: '', detailsUrl: 'https://example.test/2' }
+          ]
+        });
+      }
+      throw new Error(`Unexpected command: ${cmd}`);
+    }
+  });
+
+  const status = await provider.checkPrStatus(42);
+  assert.equal(status.rollupMalformed, false);
+  assert.equal(status.checks.length, 2);
+  assert.deepEqual(status.checks.map(c => c.bucket), ['pending', 'pending']);
+  assert.equal(status.pendingCount, 2);
+  assert.equal(status.allPassed, false);
+  assert.equal(status.completed, false);
+});
diff --git a/tests/sdw_ship_pr_convergence_checks.test.cjs b/tests/sdw_ship_pr_convergence_checks.test.cjs
index 55bf8b2..25c4c8e 100644
--- a/tests/sdw_ship_pr_convergence_checks.test.cjs
+++ b/tests/sdw_ship_pr_convergence_checks.test.cjs
@@ -292,3 +292,140 @@ test('00099 CR-004: an approved check replaced by a queued run triggers preempti
     fs.rmSync(tmpDir, { recursive: true, force: true });
   }
 });
+
+// Spec 00137 / issue #207: a polling loop over `gh pr checks --json
+// bucket,name --jq ...` printed an empty bucket on every poll and never
+// matched a terminal state. The wait must map the real bucket values
+// explicitly and fail loudly (raw output + stderr attached) after bounded
+// retries on an empty or bucket-missing rollup, never loop as pending.
+
+test('00137 AC1: GitHub checkPrStatus maps pass/fail/pending/skipping/cancel buckets explicitly', async () => {
+  const cases = [
+    { bucket: 'pass', allPassed: true, completed: true, pendingCount: 0, failedCount: 0 },
+    { bucket: 'fail', allPassed: false, completed: true, pendingCount: 0, failedCount: 1 },
+    { bucket: 'pending', allPassed: false, completed: false, pendingCount: 1, failedCount: 0 },
+    { bucket: 'skipping', allPassed: true, completed: true, pendingCount: 0, failedCount: 0 },
+    { bucket: 'cancel', allPassed: false, completed: true, pendingCount: 0, failedCount: 1 }
+  ];
+  for (const expected of cases) {
+    const provider = createScmProvider('github', {
+      executor: (cmd) => {
+        if (cmd.includes('pr checks')) {
+          return JSON.stringify([{ name: 'ci', state: expected.bucket, bucket: expected.bucket, link: '' }]);
+        }
+        throw new Error(`Unexpected command: ${cmd}`);
+      }
+    });
+    const status = await provider.checkPrStatus(42);
+    assert.strictEqual(status.rollupMalformed, false, `bucket "${expected.bucket}" is a valid gh bucket`);
+    assert.strictEqual(status.allPassed, expected.allPassed, `bucket "${expected.bucket}" allPassed`);
+    assert.strictEqual(status.completed, expected.completed, `bucket "${expected.bucket}" is ${expected.completed ? 'terminal' : 'the only non-terminal bucket'}`);
+    assert.strictEqual(status.pendingCount, expected.pendingCount, `bucket "${expected.bucket}" pendingCount`);
+    assert.strictEqual(status.failedCount, expected.failedCount, `bucket "${expected.bucket}" failedCount`);
+  }
+  assert.deepStrictEqual([...sdwShipPr.GH_TERMINAL_BUCKETS].sort(), ['cancel', 'fail', 'pass', 'skipping']);
+  assert.ok(sdwShipPr.GH_PASS_BUCKETS.has('pass') && sdwShipPr.GH_PASS_BUCKETS.has('skipping'), 'pass/skipping are the terminal pass buckets');
+  assert.ok(sdwShipPr.GH_FAIL_BUCKETS.has('fail') && sdwShipPr.GH_FAIL_BUCKETS.has('cancel'), 'fail/cancel are the terminal fail buckets');
+  assert.ok(sdwShipPr.GH_PENDING_BUCKETS.has('pending') && !sdwShipPr.GH_TERMINAL_BUCKETS.has('pending'), 'pending is explicit and non-terminal');
+});
+
+test('00137 AC2/AC3: bucket-missing, empty, and malformed-JSON rollups are flagged with raw output and stderr', async () => {
+  const missingBucket = createScmProvider('github', {
+    executor: () => JSON.stringify([{ name: 'test', state: '', bucket: '', link: '' }])
+  });
+  const missingStatus = await missingBucket.checkPrStatus(42);
+  assert.strictEqual(missingStatus.rollupMalformed, true, 'A bucket-missing row is malformed, not pending');
+  assert.strictEqual(missingStatus.allPassed, false);
+  assert.strictEqual(missingStatus.completed, false);
+  assert.match(missingStatus.rollupError, /missing a bucket value/, 'The error names the missing bucket');
+  assert.match(missingStatus.rollupError, /raw output:.*test/, 'The error attaches the raw rollup output');
+  assert.match(missingStatus.rollupError, /stderr:/, 'The error carries the stderr section');
+
+  const malformedJson = createScmProvider('github', {
+    executor: () => {
+      const err = new Error('exit 1');
+      err.stdout = 'not-json-xyz';
+      err.stderr = 'gh boom stderr';
+      throw err;
+    }
+  });
+  const malformedStatus = await malformedJson.checkPrStatus(42);
+  assert.strictEqual(malformedStatus.rollupMalformed, true, 'Malformed JSON is malformed, not a line-parsed pending check');
+  assert.match(malformedStatus.rollupError, /not-json-xyz/, 'Malformed JSON attaches the raw stdout');
+  assert.match(malformedStatus.rollupError, /gh boom stderr/, 'Malformed JSON does not suppress stderr');
+
+  const emptyOutput = createScmProvider('github', { executor: () => '' });
+  const emptyStatus = await emptyOutput.checkPrStatus(42);
+  assert.strictEqual(emptyStatus.rollupMalformed, true, 'Empty stdout is an empty rollup, not a valid snapshot');
+  assert.match(emptyStatus.rollupError, /empty check rollup output/, 'The error names the empty rollup');
+
+  const noChecksYet = createScmProvider('github', { executor: () => '[]' });
+  const emptyArrayStatus = await noChecksYet.checkPrStatus(42);
+  assert.strictEqual(emptyArrayStatus.rollupMalformed, false, 'A valid empty array stays a pre-association snapshot for the bounded checks-start wait');
+  assert.strictEqual(emptyArrayStatus.allPassed, false);
+  assert.strictEqual(emptyArrayStatus.completed, false);
+});
+
+test('00137 AC2/AC5: an empty rollup on every poll terminates the wait with a clear bounded error', async () => {
+  const { tmpDir, config, fakeExecutor } = setupScriptedChecksWorkspace([[]]);
+  try {
+    const startedAt = Date.now();
+    const report = await sdwShipPr.runShipPr({
+      projectRoot: tmpDir,
+      config,
+      head: 'develop',
+      base: 'master',
+      maxIterations: 5,
+      pollIntervalMs: 100,
+      checksStartTimeoutMs: 120,
+      checksStartIntervalMs: 10
+    }, fakeExecutor);
+    const elapsedMs = Date.now() - startedAt;
+
+    assert.ok(elapsedMs < 5000, `The empty-rollup wait terminates at its bound instead of looping (elapsed ${elapsedMs}ms)`);
+    assert.ok(report.reviewConvergence.rounds < 5, `The wait stops before the round ceiling (rounds ${report.reviewConvergence.rounds})`);
+    assert.strictEqual(report.reviewConvergence.converged, false);
+    assert.strictEqual(report.success, false);
+    assert.strictEqual(report.shipStatus, 'review_pending');
+    assert.strictEqual(report.reviewConvergence.checksStart.detected, false, 'No check ever started');
+    assert.ok(report.reviewConvergence.checksStart.polls >= 2, 'The empty rollup was retried a bounded number of times');
+    assert.match(report.reviewConvergence.rollupError, /Malformed or empty check rollup after \d+ poll attempt\(s\)/, 'The terminal error names the bounded retry exhaustion');
+    assert.match(report.reviewConvergence.rollupError, /raw output: \[\]/, 'The terminal error attaches the raw empty rollup');
+    assert.strictEqual(report.error, report.reviewConvergence.rollupError, 'The report carries the same clear error');
+    assert.strictEqual(report.blocking, true, 'An empty rollup blocks delivery loudly, not as a healthy pending wait');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00137 AC2/AC5/AC3: a bucket-missing rollup on every poll terminates the wait with raw output attached', async () => {
+  const { tmpDir, config, fakeExecutor } = setupScriptedChecksWorkspace([
+    [{ name: 'test', state: '', bucket: '', link: '' }]
+  ]);
+  try {
+    const startedAt = Date.now();
+    const report = await sdwShipPr.runShipPr({
+      projectRoot: tmpDir,
+      config,
+      head: 'develop',
+      base: 'master',
+      maxIterations: 5,
+      pollIntervalMs: 100,
+      checksStartTimeoutMs: 120,
+      checksStartIntervalMs: 10
+    }, fakeExecutor);
+    const elapsedMs = Date.now() - startedAt;
+
+    assert.ok(elapsedMs < 5000, `The bucket-missing wait terminates at its bound instead of looping (elapsed ${elapsedMs}ms)`);
+    assert.ok(report.reviewConvergence.rounds < 5, `The wait stops before the round ceiling (rounds ${report.reviewConvergence.rounds})`);
+    assert.strictEqual(report.reviewConvergence.converged, false);
+    assert.strictEqual(report.success, false);
+    assert.strictEqual(report.shipStatus, 'review_pending');
+    assert.match(report.reviewConvergence.rollupError, /missing a bucket value/, 'The terminal error names the bucket-missing row');
+    assert.match(report.reviewConvergence.rollupError, /raw output:.*test/, 'The terminal error attaches the raw rollup output');
+    assert.match(report.reviewConvergence.rollupError, /stderr:/, 'The terminal error carries the stderr section');
+    assert.strictEqual(report.error, report.reviewConvergence.rollupError);
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
diff --git a/tests/sdw_ship_pr_wait_progress.test.cjs b/tests/sdw_ship_pr_wait_progress.test.cjs
index 1713669..7bfffcd 100644
--- a/tests/sdw_ship_pr_wait_progress.test.cjs
+++ b/tests/sdw_ship_pr_wait_progress.test.cjs
@@ -498,3 +498,38 @@ test('00132 AC3: progress logging preserves the bounded merge settle timeout', {
     fs.rmSync(tmpDir, { recursive: true, force: true });
   }
 });
+
+test('00137 AC4/AC5: the bounded poll emits segmented attempt progress on an empty rollup and then terminates', { timeout: 30000 }, async () => {
+  const { tmpDir, config } = setupTestWorkspace();
+  const capture = startCapture();
+  const fakeExecutor = fakeChecksExecutor([[]], capture.events);
+  try {
+    const startedAt = Date.now();
+    const report = await sdwShipPr.runShipPr({
+      projectRoot: tmpDir,
+      config,
+      head: 'develop',
+      base: 'master',
+      maxIterations: 5,
+      pollIntervalMs: 100,
+      checksStartTimeoutMs: 120,
+      checksStartIntervalMs: 10
+    }, fakeExecutor);
+    const elapsedMs = Date.now() - startedAt;
+
+    assert.ok(elapsedMs < 5000, `The empty-rollup poll terminates at its bound (elapsed ${elapsedMs}ms)`);
+    const progress = capture.logLines().filter(isProgressLine);
+    assert.ok(progress.length >= 2, `Each bounded poll segment logs elapsed+summary progress (found ${progress.length})`);
+    const segments = progress.filter(line => /Waiting for checks to start/.test(line));
+    assert.ok(segments.length >= 2, `Segmented poll progress lines are emitted per attempt (found ${segments.length})`);
+    assert.ok(segments.every(line => /attempt \d+/.test(line) && /checks-start timeout 120ms/.test(line)),
+      `Progress lines carry the attempt count and the timeout bound: ${segments[0] || ''}`);
+    assert.ok(report.reviewConvergence.rounds < 5, 'The wait terminates instead of consuming every convergence round');
+    assert.match(report.reviewConvergence.rollupError, /Malformed or empty check rollup/, 'The terminated wait carries the clear rollup error');
+    assert.strictEqual(report.reviewConvergence.converged, false);
+    assert.strictEqual(report.shipStatus, 'review_pending');
+  } finally {
+    capture.restore();
+    fs.rmSync(tmpDir, { recursive: true, force: true });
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
