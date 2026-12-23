# Conformance judge — 00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (7)
- AC1: When `sdw-spec new` or `sdw-spec import` scaffolds a specification, the final section shall be `## Memory Reconciliation` with Consulted, Fixed by this spec, and Not fixed parts.
- AC2: If a draft in authoring mode lacks the Memory Reconciliation section, then the system shall fail authoring validation, while a pre-rule approved or implemented specification shall still pass validation.
- AC3: When `sdw-memory forget` runs with a slug, the wrapper shall remove or archive the record on each enabled backend, shall soft-archive vault records without purge, and shall report forgotten versus skipped.
- AC4: If every memory backend is disabled or noop, then the system shall record skipped for `sdw-memory forget` and shall exit 0 without blocking the caller.
- AC5: When a delivered run fixes a listed trap with run evidence, the system shall record the trap as forgotten in Step 8 `memoryReconciliation` and later queries shall not return the trap.
- AC6: If a memory backend fails during Step 8 reconciliation, then the system shall continue delivery with the failure recorded on the run state and the delivery outcome unchanged.
- AC7: The system shall forget no trap on topic similarity alone, because forgetting requires passing criterion or test evidence from the delivering run.

## Code diff (10 file(s), 64812 byte(s))

### Touched files
- skills/sdw-memory/references/memory_protocol.md
- skills/sdw-memory/scripts/backends/traps.cjs
- skills/sdw-memory/scripts/sdw_memory.cjs
- skills/sdw-run/references/orchestrator_protocol.md
- skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
- skills/sdw-spec/references/spec_standard.md
- skills/sdw-spec/scripts/spec_creator.cjs
- skills/sdw-spec/scripts/validate_spec.cjs
- tests/sdw_memory.test.cjs
- tests/sdw_spec.test.cjs

```diff
diff --git a/skills/sdw-memory/references/memory_protocol.md b/skills/sdw-memory/references/memory_protocol.md
index a9568ad..bbbeceb 100644
--- a/skills/sdw-memory/references/memory_protocol.md
+++ b/skills/sdw-memory/references/memory_protocol.md
@@ -43,7 +43,11 @@ integration — when the `memo` CLI is reachable (`SDW_MEMORY_NO_MEMO=1` opts
 out); otherwise fall back to the local `traps` file, then memory files.
 Explicit `--backend ws-memo|traps|files|constitution|history|all` pins the
 target set (`all` writes every writable backend on record; `files`,
-`constitution`, and `history` are read-only).
+`constitution`, and `history` are read-only for record/query). `forget`
+accepts `--backend auto|ws-memo|traps|files|all` only: `auto` and `all`
+target every enabled forgetable backend (`ws-memo`, `traps`, `files`);
+`constitution` and `history` are read-only sources and never forget
+targets.
 
 `.sdw/config.json` selects enabled backends per user:
 
@@ -62,12 +66,19 @@ doctor` reports both.
 
 - `traps`: `{projectRoot}/.sdw/memory/traps.md` (`| Slug | Title | Layer | Avoid | Action | Date |`).
   Query filters rows by the text and its keywords; record appends one row per
-  new slug; consolidate merges same-slug rows keeping the first.
-- `files`: `MEMORY.md`, `.sdw/MEMORY.md`, `memory/*.md` (read-only).
-  Query scans matching lines; record and consolidate do not apply.
+  new slug; consolidate merges same-slug rows keeping the first; forget
+  removes the row(s) for the slug, leaving every other line verbatim.
+- `files`: `MEMORY.md`, `.sdw/MEMORY.md`, `memory/*.md` (read-only for
+  record/query; the traps table itself is excluded).
+  Query scans matching lines; record and consolidate do not apply; forget
+  removes the lines that name the slug (`<slug>` as a whole token),
+  leaving sibling lines verbatim.
 - `ws-memo`: vault records via `memo search` (`--kinds trap`) and `memo upsert`
   (`--kind trap`, body in DO NOT / INSTEAD DO form). Vault records are never
-  auto-deleted by this skill; lifecycle stays with `memo gc` / `forget`.
+  auto-deleted by this skill (consolidate included); the only legal
+  retirement path is forget, which soft-archives through
+  `memo forget --kind trap --slug <slug>` and never purges (`--purge` is
+  never passed).
 - `constitution`: Product Constitution router/area files resolved from
   `constitution.file`/`constitution.areasDir`, read-only; requires
   `constitution.enabled` and a readable router, otherwise queries report
@@ -117,6 +128,15 @@ including `constitution` and `history`.
 `record` returns `{ slug, recorded: [{ backend, slug }], skipped: [...] }` and
 exits non-zero with an error string when nothing was recorded.
 
+`forget` returns `{ slug, forgotten: [{ backend, slug }], skipped: [{ backend, reason }] }`
+and exits `0` both when the slug is forgotten and when every targeted
+backend is disabled, unavailable, or holds no record (each recorded under
+`skipped` with a reason such as `no record found for slug "<slug>"` or
+`<backend> backend disabled in .sdw/config.json memory.backends`). It
+exits non-zero only for an unknown backend
+(`unknown backend "<name>" (expected auto|ws-memo|traps|files|all)`) or a
+missing slug. A forgotten slug never appears in later `query` results.
+
 `consolidate` returns `{ backend, removed, kept, note? }` (vault: `removed: 0`
 with a lifecycle note).
 
diff --git a/skills/sdw-memory/scripts/backends/traps.cjs b/skills/sdw-memory/scripts/backends/traps.cjs
index c2eafd2..fea162e 100644
--- a/skills/sdw-memory/scripts/backends/traps.cjs
+++ b/skills/sdw-memory/scripts/backends/traps.cjs
@@ -80,6 +80,28 @@ class TrapsBackend extends MemoryBackend {
     return { slug, recorded: true, backend: 'traps' };
   }
 
+  forget(slug) {
+    const target = String(slug || '').trim();
+    const { trapsPath, exists } = readTrapRows(this.root);
+    if (!exists || !target) return { forgotten: false, reason: `no record found for slug "${target}"` };
+    const lines = fs.readFileSync(trapsPath, 'utf8').split('\n');
+    let removed = 0;
+    const kept = lines.filter((rawLine) => {
+      const line = rawLine.trim();
+      if (!line.startsWith('|')) return true;
+      const cells = line.split('|').map(c => c.trim());
+      const rowSlug = cells.length > 1 ? cells[1] : '';
+      if (rowSlug === target && !/^slugs?$/i.test(rowSlug) && !/^-+$/.test(rowSlug)) {
+        removed += 1;
+        return false;
+      }
+      return true;
+    });
+    if (removed === 0) return { forgotten: false, reason: `no record found for slug "${target}"` };
+    fs.writeFileSync(trapsPath, kept.join('\n'), 'utf8');
+    return { forgotten: true, slug: target };
+  }
+
   consolidate(dryRun) {
     const { trapsPath, rows, exists } = readTrapRows(this.root);
     if (!exists) return { removed: 0, kept: 0, note: 'no traps file present' };
diff --git a/skills/sdw-memory/scripts/sdw_memory.cjs b/skills/sdw-memory/scripts/sdw_memory.cjs
index 87616a1..0d1cfc2 100644
--- a/skills/sdw-memory/scripts/sdw_memory.cjs
+++ b/skills/sdw-memory/scripts/sdw_memory.cjs
@@ -2,7 +2,7 @@
 'use strict';
 /**
  * sdw-memory Tier-3 helper (stdlib only: fs, path, child_process, os).
- * Central wrapper for product knowledge: query/record/consolidate/classify
+ * Central wrapper for product knowledge: query/record/forget/consolidate/classify
  * memory entries (trap|gap|pattern|error) across pluggable store backends.
  *
  * Backends live in separated contract files and are the only modules that
@@ -24,7 +24,8 @@ const os = require('os');
 const crypto = require('crypto');
 const { spawnSync } = require('child_process');
 const { createBackend } = require('./backends/base.cjs');
-const { memoDisabled, memoAvailable, resolveSkillDir, wsMemoStatus } = require('./backends/wsmemo.cjs');
+const { trapsPathFor } = require('./backends/traps.cjs');
+const { memoDisabled, memoAvailable, resolveSkillDir, wsMemoStatus, runMemo, MEMO_TIMEOUT_WRITE_MS } = require('./backends/wsmemo.cjs');
 
 const KINDS = new Set(['trap', 'gap', 'pattern', 'error']);
 const CORE_MODULES = new Set(['fs', 'path', 'os', 'child_process', 'util', 'crypto']);
@@ -1302,6 +1303,102 @@ function consolidateMemory(root, options = {}) {
   return { exit: 0, report: { backend: 'traps', removed: r.removed, kept: r.kept, dryRun: Boolean(options.dryRun), ...(r.note ? { note: r.note } : {}) } };
 }
 
+function slugLinePattern(slug) {
+  const escaped = String(slug).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
+  return new RegExp(`(^|[^a-z0-9-])${escaped}([^a-z0-9-]|$)`);
+}
+
+/* Files-backend forget: drop every line that names the slug from the same
+   memory-file candidates the files backend queries (MEMORY.md,
+   .sdw/MEMORY.md, memory/*.md, .sdw/memory/*.md), excluding the traps
+   table itself. Sibling lines without the slug survive verbatim. */
+function forgetFromMemoryFiles(root, slug) {
+  const rootAbs = path.resolve(root);
+  const candidates = [
+    path.join(rootAbs, 'MEMORY.md'),
+    path.join(rootAbs, '.sdw', 'MEMORY.md')
+  ];
+  const addDir = (dir) => {
+    try {
+      if (fs.existsSync(dir) && fs.statSync(dir).isDirectory()) {
+        for (const entry of fs.readdirSync(dir)) {
+          if (entry.toLowerCase().endsWith('.md')) candidates.push(path.join(dir, entry));
+        }
+      }
+    } catch (e) {}
+  };
+  addDir(path.join(rootAbs, 'memory'));
+  addDir(path.join(rootAbs, '.sdw', 'memory'));
+  const excludedTable = norm(trapsPathFor(rootAbs));
+  const pattern = slugLinePattern(slug);
+  let removed = 0;
+  for (const abs of candidates.filter(p => norm(p) !== excludedTable)) {
+    let content;
+    try {
+      if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) continue;
+      content = fs.readFileSync(abs, 'utf8');
+    } catch (e) { continue; }
+    const lines = content.split('\n');
+    const kept = lines.filter(line => !pattern.test(line));
+    const dropped = lines.length - kept.length;
+    if (dropped > 0) {
+      removed += dropped;
+      fs.writeFileSync(abs, kept.join('\n'), 'utf8');
+    }
+  }
+  if (removed === 0) return { forgotten: false, reason: `no record found for slug "${slug}"` };
+  return { forgotten: true, slug };
+}
+
+/* Forget one slug on each targeted backend: traps rows are removed, files
+   stanza lines naming the slug are removed, and vault records are
+   soft-archived through `memo forget` (never purge). Disabled or
+   unavailable backends and absent records are recorded as skipped; the
+   only failure exit is an unknown backend or a missing slug, so a fully
+   skipped run still exits 0 and never blocks the caller. */
+function forgetMemory(root, slug, options = {}) {
+  const target = String(slug || '').trim();
+  const backendOpt = options.backend === undefined || options.backend === null ? 'auto' : String(options.backend).toLowerCase();
+  if (!['auto', 'ws-memo', 'traps', 'files', 'all'].includes(backendOpt)) {
+    return { exit: 1, error: `unknown backend "${options.backend}" (expected auto|ws-memo|traps|files|all)` };
+  }
+  if (!target) return { exit: 1, error: 'forget requires a slug' };
+  const cfg = backendsEnabled(root, backendOpt);
+  if (cfg.error) return { exit: 1, error: cfg.error };
+  const rootAbs = path.resolve(root);
+  const vaultUp = !memoDisabled() && memoAvailable();
+  const candidates = (backendOpt === 'auto' || backendOpt === 'all') ? ['ws-memo', 'traps', 'files'] : [backendOpt];
+  const forgotten = [];
+  const skipped = [];
+  for (const name of candidates) {
+    const enabled = name === 'ws-memo' ? cfg.enabled['ws-memo'] : cfg.enabled[name];
+    if (!enabled) {
+      skipped.push({ backend: name, reason: `${name} backend disabled in .sdw/config.json memory.backends` });
+      continue;
+    }
+    if (name === 'ws-memo' && !vaultUp) {
+      skipped.push({ backend: 'ws-memo', reason: 'memo CLI unavailable' });
+      continue;
+    }
+    let result;
+    try {
+      if (name === 'traps') {
+        result = createBackend('traps', { root: rootAbs }).forget(target);
+      } else if (name === 'files') {
+        result = forgetFromMemoryFiles(rootAbs, target);
+      } else {
+        const r = runMemo(['forget', '--kind', 'trap', '--slug', target, '--cwd', rootAbs, '--json'], { timeout: MEMO_TIMEOUT_WRITE_MS });
+        result = r.ok ? { forgotten: true, slug: target } : { forgotten: false, reason: r.reason || 'memo forget failed' };
+      }
+    } catch (e) {
+      result = { forgotten: false, reason: e.message };
+    }
+    if (result.forgotten) forgotten.push({ backend: name, slug: target });
+    else skipped.push({ backend: name, reason: result.reason || `no record found for slug "${target}"` });
+  }
+  return { exit: 0, report: { slug: target, forgotten, skipped } };
+}
+
 function cmdDoctor(options = {}) {
   const root = path.resolve(options.root || findProjectRoot());
   const issues = [];
@@ -1402,6 +1499,7 @@ Backends live in scripts/backends/ (contract: backends/base.cjs). Default backen
 Usage:
   node sdw_memory.cjs query "<text>" [--kind <kind>] [--backend auto|ws-memo|traps|files|constitution|history|all] [--limit N] [--json]
   node sdw_memory.cjs record --kind <kind> --title "..." --avoid "..." --action "..." [--slug S] [--tags a,b] [--paths f] [--layer L] [--severity S] [--backend ...] [--json]
+  node sdw_memory.cjs forget <slug> [--backend auto|ws-memo|traps|files|all] [--json]
   node sdw_memory.cjs consolidate [--backend traps] [--dry-run] [--json]
   node sdw_memory.cjs classify "<text>" [--json]
   node sdw_memory.cjs doctor [--json]`);
@@ -1437,6 +1535,15 @@ Usage:
     else console.log(`[sdw-memory] Recorded ${r.report.slug}: ${r.report.recorded.map(x => x.backend).join(', ')}`);
     process.exit(0);
   }
+  if (options.subcommand === 'forget') {
+    const slug = (options.text || '').trim().split(/\s+/)[0] || options.slug || '';
+    if (!slug) { console.error('[sdw-memory] Error: forget requires a slug'); process.exit(1); }
+    const r = forgetMemory(root, slug, { backend: options.backend });
+    if (r.exit !== 0) { console.error(`[sdw-memory] Error: ${r.error}`); process.exit(1); }
+    if (options.json) console.log(JSON.stringify(r.report, null, 2));
+    else console.log(`[sdw-memory] Forget ${r.report.slug}: forgotten=${r.report.forgotten.map(x => x.backend).join(', ') || 'none'}; skipped=${r.report.skipped.map(x => `${x.backend} (${x.reason})`).join(', ') || 'none'}`);
+    process.exit(0);
+  }
   if (options.subcommand === 'consolidate') {
     const r = consolidateMemory(root, { backend: options.backend === 'auto' ? 'traps' : options.backend, dryRun: options.dryRun });
     if (r.exit !== 0) { console.error(`[sdw-memory] Error: ${r.error}`); process.exit(1); }
@@ -1453,7 +1560,7 @@ Usage:
     const r = cmdDoctor({ root, json: options.json });
     process.exit(r.exit);
   }
-  console.error(`[sdw-memory] Unknown subcommand "${options.subcommand}". Use query|record|consolidate|classify|doctor.`);
+  console.error(`[sdw-memory] Unknown subcommand "${options.subcommand}". Use query|record|forget|consolidate|classify|doctor.`);
   process.exit(1);
 }
 
@@ -1461,7 +1568,7 @@ module.exports = {
   findProjectRoot, keywordsOf, slugOf, memoAvailable, memoDisabled,
   resolveSkillDir, wsMemoStatus, trapsPathFor: require('./backends/traps.cjs').trapsPathFor,
   consultMemory, queryMemory, queryTraps, queryConstitution, queryHistory, redactHistorySecrets, recordMemory, recordTrap, loadMemoryConfig, backendsEnabled,
-  classifyMemory, consolidateMemory, cmdDoctor
+  classifyMemory, forgetMemory, consolidateMemory, cmdDoctor
 };
 
 if (require.main === module) main();
diff --git a/skills/sdw-run/references/orchestrator_protocol.md b/skills/sdw-run/references/orchestrator_protocol.md
index b20c2ac..31c4342 100644
--- a/skills/sdw-run/references/orchestrator_protocol.md
+++ b/skills/sdw-run/references/orchestrator_protocol.md
@@ -251,6 +251,7 @@ Step 8 delegates all final PR verification gates, remote publishing, SCM submiss
 - **Responsibilities Delegated to `sdw-ship-pr`:**
   - Evaluation of pre-PR instructions and lifecycle commands (`prePrCommand`, `prePrInstructions`).
   - Constitution hook (when `constitution.enabled` is true): runs `sdw-project update --spec <slug>` in the pre-PR gates and includes the changed constitution files in the delivery commit before push; a failed update is recorded on the board and delivery continues.
+  - Memory reconciliation hook (spec 00141 AC5/AC6): beside the constitution hook, `reconcileStep8Memory(projectRoot, { fixed: [{ slug, evidence }], backend })` in `sdw_ship_pr.cjs` forgets only traps listed as fixed by the spec with non-empty passing criterion or test evidence from the delivering run, in the fixed list's declared order, through `sdw-memory`; record the resulting `memoryReconciliation` (`forgotten`/`skipped`/`failed` per backend) in `steps[8].output` and the delivery report. A backend failure is recorded in `failed` and delivery continues with its outcome unchanged (exit 0); a listed trap without run evidence stays active as `skipped`, never forgotten on topic similarity alone.
   - Pre-PR build and test verification gates (`requiredBuild`, `runAllTests`).
   - Remote branch pushing (`pushDelivery` or `--push`).
   - Pull request creation and idempotent reuse across SCM providers (`github`, `ado`, `none`). The PR base is `branching.integrationBranch`; an explicit `--base` and the legacy fallbacks keep lower priority.
diff --git a/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs b/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
index 1fd6d0d..fb869d4 100644
--- a/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
+++ b/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
@@ -980,6 +980,67 @@ function constitutionDeliveryFiles(projectRoot, config = {}) {
   return files;
 }
 
+// Step 8 memory reconciliation (spec 00141 AC5/AC6): forget only traps the
+// delivering run lists as fixed with non-empty run evidence, in the fixed
+// list's declared order, through sdw-memory's forgetMemory. Fail open: a
+// backend failure is recorded in `failed` and the call always exits 0, so
+// delivery continues with its outcome unchanged. A listed slug without
+// evidence is recorded as skipped and stays active (never topic similarity).
+function reconcileStep8Memory(projectRoot, options = {}) {
+  const backend = options && options.backend !== undefined && options.backend !== null
+    ? String(options.backend)
+    : 'auto';
+  const fixed = options && Array.isArray(options.fixed) ? options.fixed : [];
+  const memoryReconciliation = { forgotten: [], skipped: [], failed: [] };
+  let sdwMemory = null;
+  let loadError = null;
+  try {
+    sdwMemory = require('../../sdw-memory/scripts/sdw_memory.cjs');
+    if (!sdwMemory || typeof sdwMemory.forgetMemory !== 'function') {
+      throw new Error('sdw-memory forgetMemory surface unavailable');
+    }
+  } catch (e) {
+    loadError = e;
+  }
+  for (const entry of fixed) {
+    const slug = entry && typeof entry === 'object'
+      ? String(entry.slug || '').trim()
+      : String(entry || '').trim();
+    const evidence = entry && typeof entry === 'object' ? entry.evidence : undefined;
+    if (typeof evidence !== 'string' || !evidence.trim()) {
+      memoryReconciliation.skipped.push({ backend, reason: `no run evidence for slug "${slug}"` });
+      continue;
+    }
+    if (loadError) {
+      memoryReconciliation.failed.push({ backend, slug, reason: loadError.message });
+      continue;
+    }
+    let result;
+    try {
+      result = sdwMemory.forgetMemory(projectRoot, slug, { backend });
+    } catch (e) {
+      memoryReconciliation.failed.push({ backend, slug, reason: e.message });
+      continue;
+    }
+    if (!result || result.exit !== 0) {
+      memoryReconciliation.failed.push({
+        backend,
+        slug,
+        reason: (result && result.error) || 'sdw-memory forget failed'
+      });
+      continue;
+    }
+    const report = result.report || {};
+    for (const forgotten of report.forgotten || []) {
+      memoryReconciliation.forgotten.push({ backend: forgotten.backend, slug: forgotten.slug });
+    }
+    for (const skipped of report.skipped || []) {
+      memoryReconciliation.skipped.push({ backend: skipped.backend, reason: skipped.reason });
+    }
+  }
+  return { exit: 0, memoryReconciliation };
+}
+
 // Files the current run actually produced, used as the conservative default
 // when the host agent has not produced an approved dirty-file list.
 function collectRunFiles(projectRoot, options = {}, config = {}) {
@@ -3170,6 +3231,7 @@ module.exports = {
   commitDirtyWorktree,
   collectRunFiles,
   constitutionDeliveryFiles,
+  reconcileStep8Memory,
   cmdDirtyPlan,
   GH_CHECK_BUCKETS,
   GH_PASS_BUCKETS,
diff --git a/skills/sdw-spec/references/spec_standard.md b/skills/sdw-spec/references/spec_standard.md
index 08f908a..027b2a9 100644
--- a/skills/sdw-spec/references/spec_standard.md
+++ b/skills/sdw-spec/references/spec_standard.md
@@ -57,7 +57,7 @@ A specification written in dual-layer format places two areas in one file, Area
 - **Single-source rule:** normative acceptance criteria live once, in Area 2. Area 1 must not duplicate the EARS list (`single-source` defect).
 - **Precedence:** Area 2 is normative on conflict. An Area 1/Area 2 conflict surfaces as a specification defect (`area-conflict`) in authoring validation rather than passing silently.
 - **Detection:** `validate_spec.cjs` detects the format by the pinned heading lines. Both areas present in order is `dual-layer`; a missing area (`area-missing`), out-of-order areas (`area-order`), an area empty of required content (`area1-empty`, `area1-content`, `area2-empty`, `area2-steps`, `area2-done-when`, `area2-files`, `area2-acceptance-criteria`, `area2-invariants`, `area2-negative`, `area2-validation`), or partial/malformed markers fail closed in authoring mode instead of being silently misread as single-layer.
-- **Section mapping:** `## Description` and `### Design Intent` map to Area 1 (plain rewrite); `## Acceptance Criteria` (EARS), `## Invariants & Edge Cases`, `## Definition of Ready (DoR)`, and `## Validation & Observation Notes` map to Area 2; `## Out of Scope` maps to Area 1 (plain) and, where execution depends on it, a restated prohibition to Area 2 steps; human-confirmed `## Assumptions & Open Questions` items map to Area 1 and chosen defaults the execution depends on are also pinned in Area 2; `## Notes` splits between human constraints (Area 1) and signatures/schemas (Area 2).
+- **Section mapping:** `## Description` and `### Design Intent` map to Area 1 (plain rewrite); `## Acceptance Criteria` (EARS), `## Invariants & Edge Cases`, `## Definition of Ready (DoR)`, `## Validation & Observation Notes`, and the final `## Memory Reconciliation` section map to Area 2; `## Out of Scope` maps to Area 1 (plain) and, where execution depends on it, a restated prohibition to Area 2 steps; human-confirmed `## Assumptions & Open Questions` items map to Area 1 and chosen defaults the execution depends on are also pinned in Area 2; `## Notes` splits between human constraints (Area 1) and signatures/schemas (Area 2).
 - **Legacy specs:** a single-layer specification with no area markers validates exactly as today in every mode. Existing specs are not migrated; rewrite to dual-layer happens only on explicit request.
 - **Scaffolding:** `sdw-spec new` / `import` scaffolds (`spec_creator.cjs` `synthesizeCanonicalSpec()`) create both areas under the pinned headings, ready for refine authoring.
 
@@ -92,6 +92,10 @@ A valid single-layer specification must contain the following section hierarchy
 12. `## Validation & Observation Notes`
     - `### Telemetry & Observable Signals`
     - `### Negative & Failing Test Scenarios` (at least one failing/error test case).
+13. `## Memory Reconciliation` *(final section; `sdw-spec new` / `import` scaffold it with the three parts below, each allowed `n/a because <reason>`; hard authoring failure applies to tracker (`github` / `azure-devops`) dual-layer specifications still being authored (`draft` / `awaiting-approval`), mirroring the Invariants gate precedent, while local specs, legacy single-layer specs, and approved (`ready-to-implement`) / `implemented` / `abandoned` history stay valid)*
+    - Consulted: the memory traps consulted while authoring this specification, or `n/a because <reason>`.
+    - Fixed by this spec: each consulted trap this specification fixes, to be forgotten at delivery on run evidence, or `n/a because <reason>`.
+    - Not fixed: each consulted trap this specification does not fix, or `n/a because <reason>`.
 
 ### Preparation and refine authoring (`new` / `import`)
 
diff --git a/skills/sdw-spec/scripts/spec_creator.cjs b/skills/sdw-spec/scripts/spec_creator.cjs
index c38c3a3..d771347 100644
--- a/skills/sdw-spec/scripts/spec_creator.cjs
+++ b/skills/sdw-spec/scripts/spec_creator.cjs
@@ -266,6 +266,12 @@ ${importNote}- All helper scripts and tooling anchors must use Node.js CommonJS
 ### Negative & Failing Test Scenarios
 
 - Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
+
+## Memory Reconciliation
+
+- Consulted: name the memory traps consulted while authoring this specification, or state \`n/a because <reason>\` when none applies.
+- Fixed by this spec: name each consulted trap this specification fixes and will forget at delivery on run evidence, or state \`n/a because <reason>\` when none applies.
+- Not fixed: name each consulted trap this specification does not fix, or state \`n/a because <reason>\` when none applies.
 `;
 }
 
diff --git a/skills/sdw-spec/scripts/validate_spec.cjs b/skills/sdw-spec/scripts/validate_spec.cjs
index c3e8ede..cb6fe86 100644
--- a/skills/sdw-spec/scripts/validate_spec.cjs
+++ b/skills/sdw-spec/scripts/validate_spec.cjs
@@ -349,6 +349,32 @@ const SCAFFOLD_PROMPTS = [
   /describe multi-attempt sequences/,
 ];
 
+const MEMORY_RECONCILIATION_HEADING = '## Memory Reconciliation';
+
+// Spec 00141 AC2 scoping (spec Assumptions chosen default + the Invariants
+// gate precedent above): hard authoring failure only for tracker specs
+// still being authored (draft/awaiting-approval) in dual-layer format.
+// Local specs (treatment unsettled in the spec assumptions, outside the
+// import gate as with Invariants), legacy single-layer specs (which
+// validate exactly as today per spec_standard section 3), and frozen
+// approved (ready-to-implement)/implemented/abandoned history stay
+// outside the hard gate. Awaiting-approval is still authoring, mirroring
+// invariantsApplicable; ready-to-implement is the approved state AC2
+// exempts alongside implemented.
+function memoryReconciliationApplicable(fm, isDualLayer) {
+  if (!fm || !isDualLayer) return false;
+  if (!['github', 'azure-devops'].includes(fm.source)) return false;
+  return ['draft', 'awaiting-approval'].includes(fm.status);
+}
+
+function memoryReconciliationFindings(text) {
+  if (headingPresent(text, MEMORY_RECONCILIATION_HEADING)) return [];
+  return [{
+    code: 'memory-reconciliation',
+    message: `Required final section is missing: ${MEMORY_RECONCILIATION_HEADING} (Consulted, Fixed by this spec, Not fixed).`,
+  }];
+}
+
 function invariantsWarnings(text) {
   if (!headingPresent(text, INVARIANTS_HEADING)) return [];
   const body = sectionBody(text, INVARIANTS_HEADING);
@@ -643,6 +669,12 @@ function validate(text, options) {
   const isDualLayer = dual.format === 'dual-layer';
   errors.push(...dual.errors);
 
+  // Spec 00141 AC2: authoring-mode Memory Reconciliation gate, scoped by
+  // memoryReconciliationApplicable (tracker, dual-layer, still authoring).
+  if (mode === 'authoring' && memoryReconciliationApplicable(fm, isDualLayer)) {
+    errors.push(...memoryReconciliationFindings(normalizedText));
+  }
+
   if (!isDualLayer) {
     for (const heading of ['## Description', '## Acceptance Criteria']) {
       if (!normalizedText.includes(heading)) {
diff --git a/tests/sdw_memory.test.cjs b/tests/sdw_memory.test.cjs
index 22f5c4e..d82fea2 100644
--- a/tests/sdw_memory.test.cjs
+++ b/tests/sdw_memory.test.cjs
@@ -224,3 +224,507 @@ test('sdw-memory - memory.backends config defaults to enabled', () => {
     fs.rmSync(root, { recursive: true, force: true });
   }
 });
+
+// Spec 00141 AC3 & AC4: sdw-memory forget removes or archives one slug on each
+// enabled backend and reports forgotten versus skipped.
+// Contract under test (the implementation task owns sdw_memory.cjs + backends):
+//   forgetMemory(root, slug, { backend }) -> { exit, report?, error? }
+//   report = { slug, forgotten: [{ backend, slug }], skipped: [{ backend, reason }] }
+// CLI: node skills/sdw-memory/scripts/sdw_memory.cjs forget <slug> [--backend ...] [--json]
+// exits 0 when the slug is forgotten or when every backend is disabled/noop.
+// Named consumers outside this spec's files: queryTraps (the sdw-run Step 8
+// reconciliation hook reads through it, so retired traps must stop appearing)
+// and consolidate's vault-lifecycle note (vault records are never
+// auto-deleted; forget is the only legal retirement path: soft-archive,
+// never purge).
+const { spawnSync: spawnSyncForForget } = require('child_process');
+const SDW_MEMORY_CLI = path.join(__dirname, '..', 'skills', 'sdw-memory', 'scripts', 'sdw_memory.cjs');
+
+function runForgetCli(root, args, extraEnv = {}) {
+  return spawnSyncForForget(process.execPath, [SDW_MEMORY_CLI, ...args], {
+    cwd: root,
+    encoding: 'utf8',
+    env: { ...process.env, ...extraEnv }
+  });
+}
+
+function trapsHasSlug(root, slug) {
+  const { readTrapRows } = require('../skills/sdw-memory/scripts/backends/traps.cjs');
+  return readTrapRows(root).rows.some((r) => r.slug === slug);
+}
+
+test('00141 AC3: forgetMemory removes a traps entry and reports forgotten versus skipped', () => {
+  const root = setupRoot();
+  try {
+    const rec = memory.recordMemory(root,
+      { kind: 'trap', title: 'Forgettable trap entry', avoid: 'Keeping stale traps', action: 'Forget them' },
+      { backend: 'traps' });
+    assert.strictEqual(rec.exit, 0);
+    const slug = rec.report.slug;
+    assert.ok(trapsHasSlug(root, slug), 'the recorded row exists before forget');
+
+    const r = memory.forgetMemory(root, slug, { backend: 'traps' });
+    assert.strictEqual(r.exit, 0, 'forget exits 0 when the entry is removed');
+    assert.strictEqual(r.report.slug, slug, 'the report names the forgotten slug');
+    assert.deepStrictEqual(r.report.forgotten, [{ backend: 'traps', slug }], 'forgotten pins the backend and slug');
+    assert.deepStrictEqual(r.report.skipped, [], 'nothing is skipped when the backend succeeds');
+    assert.strictEqual(trapsHasSlug(root, slug), false, 'the traps row is gone after forget');
+
+    // Read-only input check through the query surface: the retired trap stays gone.
+    const q = memory.queryMemory(root, 'Forgettable trap entry', { backend: 'traps' });
+    assert.strictEqual(q.hints.filter((h) => h.slug === slug).length, 0, 'later queries omit the forgotten trap');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00141 AC3: forgetMemory removes a files stanza while leaving the traps table untouched', () => {
+  const root = setupRoot();
+  try {
+    fs.mkdirSync(path.join(root, '.sdw', 'memory'), { recursive: true });
+    fs.writeFileSync(path.join(root, '.sdw', 'memory', 'notes.md'),
+      '# Notes\n\n- follow-up on forgettable-stanza-slug: verify the retry loop converges.\n- unrelated line about caching.\n', 'utf8');
+    const rec = memory.recordMemory(root,
+      { kind: 'trap', title: 'Unrelated traps row', avoid: 'A', action: 'B' },
+      { backend: 'traps' });
+    assert.strictEqual(rec.exit, 0);
+
+    const r = memory.forgetMemory(root, 'forgettable-stanza-slug', { backend: 'files' });
+    assert.strictEqual(r.exit, 0, 'forget exits 0 when the stanza is removed');
+    assert.deepStrictEqual(r.report.forgotten, [{ backend: 'files', slug: 'forgettable-stanza-slug' }]);
+    assert.deepStrictEqual(r.report.skipped, []);
+    const notes = fs.readFileSync(path.join(root, '.sdw', 'memory', 'notes.md'), 'utf8');
+    assert.ok(!notes.includes('forgettable-stanza-slug'), 'the stanza line is removed');
+    assert.ok(notes.includes('unrelated line about caching'), 'sibling lines survive');
+    assert.ok(trapsHasSlug(root, rec.report.slug), 'the traps table is untouched by a files forget');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00141 AC3 legacy: forgetMemory removes a hand-written traps row predating any marker', () => {
+  const root = setupRoot();
+  try {
+    fs.mkdirSync(path.join(root, '.sdw', 'memory'), { recursive: true });
+    fs.writeFileSync(path.join(root, '.sdw', 'memory', 'traps.md'),
+      '# Anti-Regression Traps Log\n\n| Slug | Title | Layer | Avoid | Action | Date |\n|---|---|---|---|---|---|\n| legacy-hand-row | Legacy row | general | Old habit | New habit | 2025-01-01 |\n', 'utf8');
+    const r = memory.forgetMemory(root, 'legacy-hand-row', { backend: 'traps' });
+    assert.strictEqual(r.exit, 0, 'a legacy row without any new marker is still forgettable');
+    assert.deepStrictEqual(r.report.forgotten, [{ backend: 'traps', slug: 'legacy-hand-row' }]);
+    assert.strictEqual(trapsHasSlug(root, 'legacy-hand-row'), false, 'the legacy row is gone');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00141 AC3: repeated forget after success records skipped with exit 0', () => {
+  const root = setupRoot();
+  try {
+    const rec = memory.recordMemory(root,
+      { kind: 'trap', title: 'Twice forgotten trap', avoid: 'A', action: 'B' },
+      { backend: 'traps' });
+    assert.strictEqual(rec.exit, 0);
+    const first = memory.forgetMemory(root, rec.report.slug, { backend: 'traps' });
+    assert.strictEqual(first.exit, 0);
+    assert.deepStrictEqual(first.report.forgotten, [{ backend: 'traps', slug: rec.report.slug }]);
+
+    // Failure-after-success: the second attempt records a skip, never throws.
+    const second = memory.forgetMemory(root, rec.report.slug, { backend: 'traps' });
+    assert.strictEqual(second.exit, 0, 'a repeated forget still exits 0');
+    assert.deepStrictEqual(second.report.forgotten, [], 'nothing is forgotten twice');
+    assert.strictEqual(second.report.skipped.length, 1, 'the repeat is recorded as skipped');
+    assert.strictEqual(second.report.skipped[0].backend, 'traps');
+    assert.match(second.report.skipped[0].reason, /no record|not found|nothing to forget|already forgotten/i);
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00141 AC3: forgetting an absent slug exits 0 with skipped and never throws', () => {
+  const root = setupRoot();
+  try {
+    const r = memory.forgetMemory(root, 'never-recorded-slug', { backend: 'traps' });
+    assert.strictEqual(r.exit, 0, 'an absent slug exits 0');
+    assert.deepStrictEqual(r.report.forgotten, [], 'the exact fallback forgets nothing');
+    assert.strictEqual(r.report.skipped.length, 1, 'the absent slug is recorded as skipped');
+    assert.strictEqual(r.report.skipped[0].backend, 'traps');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00141 AC3 negative: forget with an unknown backend pins the exact error', () => {
+  const root = setupRoot();
+  try {
+    const r = memory.forgetMemory(root, 'any-slug', { backend: 'nope' });
+    assert.strictEqual(r.exit, 1, 'an unknown backend exits non-zero');
+    assert.strictEqual(r.error, 'unknown backend "nope" (expected auto|ws-memo|traps|files|all)');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00141 AC3 consumer: queryTraps omits a forgotten trap (sdw-run Step 8 consumer)', () => {
+  const root = setupRoot();
+  try {
+    const rec = memory.recordMemory(root,
+      { kind: 'trap', title: 'Step eight retires this trap', avoid: 'Stale consult noise', action: 'Forget on delivery' },
+      { backend: 'traps' });
+    assert.strictEqual(rec.exit, 0);
+    const before = memory.queryTraps({ root, slug: 'Step eight retires' });
+    assert.ok(before.some((h) => h.slug === rec.report.slug), 'queryTraps finds the trap before forget');
+
+    const r = memory.forgetMemory(root, rec.report.slug, { backend: 'traps' });
+    assert.strictEqual(r.exit, 0);
+    const after = memory.queryTraps({ root, slug: 'Step eight retires' });
+    assert.strictEqual(after.filter((h) => h.slug === rec.report.slug).length, 0,
+      'queryTraps omits the forgotten trap so Step 8 reconciliation stops returning it');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00141 AC3 vault: ws-memo forget soft-archives through the vault executor and never purges', () => {
+  const root = setupRoot();
+  const binDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-memo-bin-'));
+  const logFile = path.join(root, 'memo-argv.log');
+  try {
+    fs.writeFileSync(path.join(binDir, 'memo'),
+      '#!/bin/sh\nif [ "$1" = "--help" ]; then echo "memo mock"; exit 0; fi\nprintf \'%s\\n\' "$*" >> "$MEMO_ARGV_LOG"\necho \'{"ok":true}\'\nexit 0\n', 'utf8');
+    fs.chmodSync(path.join(binDir, 'memo'), 0o755);
+
+    const savedNoMemo = process.env.SDW_MEMORY_NO_MEMO;
+    const savedPath = process.env.PATH;
+    delete process.env.SDW_MEMORY_NO_MEMO;
+    process.env.PATH = `${binDir}${path.delimiter}${savedPath}`;
+    process.env.MEMO_ARGV_LOG = logFile;
+    const wsmemoPath = require.resolve('../skills/sdw-memory/scripts/backends/wsmemo.cjs');
+    const memPath = require.resolve('../skills/sdw-memory/scripts/sdw_memory.cjs');
+    delete require.cache[wsmemoPath];
+    delete require.cache[memPath];
+    try {
+      const fresh = require('../skills/sdw-memory/scripts/sdw_memory.cjs');
+      const r = fresh.forgetMemory(root, 'vault-archived-slug', { backend: 'ws-memo' });
+      assert.strictEqual(r.exit, 0, 'vault forget exits 0 on soft-archive');
+      assert.deepStrictEqual(r.report.forgotten, [{ backend: 'ws-memo', slug: 'vault-archived-slug' }]);
+      const log = fs.existsSync(logFile) ? fs.readFileSync(logFile, 'utf8') : '';
+      assert.ok(log.length > 0, 'the vault executor must invoke the memo CLI');
+      assert.ok(/(^|\s)(forget|archive)(\s|$)/m.test(log), `the vault call archives instead of deleting: ${JSON.stringify(log)}`);
+      assert.ok(!/purge/i.test(log), 'vault forget must never purge');
+      assert.ok(log.includes('vault-archived-slug'), 'the slug reaches the vault executor');
+    } finally {
+      if (savedNoMemo === undefined) delete process.env.SDW_MEMORY_NO_MEMO;
+      else process.env.SDW_MEMORY_NO_MEMO = savedNoMemo;
+      process.env.PATH = savedPath;
+      delete process.env.MEMO_ARGV_LOG;
+      delete require.cache[require.resolve('../skills/sdw-memory/scripts/backends/wsmemo.cjs')];
+      delete require.cache[require.resolve('../skills/sdw-memory/scripts/sdw_memory.cjs')];
+    }
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+    fs.rmSync(binDir, { recursive: true, force: true });
+  }
+});
+
+test('00141 AC3 CLI: forget removes a traps entry through the command surface', () => {
+  const root = setupRoot();
+  try {
+    const rec = memory.recordMemory(root,
+      { kind: 'trap', title: 'Forget me via CLI', avoid: 'A', action: 'B' },
+      { backend: 'traps' });
+    assert.strictEqual(rec.exit, 0);
+    const r = runForgetCli(root, ['forget', rec.report.slug, '--backend', 'traps', '--json'], { SDW_MEMORY_NO_MEMO: '1' });
+    assert.strictEqual(r.status, 0, `CLI forget exits 0: ${r.stderr}`);
+    assert.strictEqual(trapsHasSlug(root, rec.report.slug), false, 'the CLI forget removes the traps row');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00141 AC4: every backend disabled records skipped and exits 0 without blocking', () => {
+  const root = setupRoot();
+  try {
+    fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
+      memory: { backends: { wsMemo: false, traps: false, files: false, constitution: false, history: false } }
+    }), 'utf8');
+    const r = memory.forgetMemory(root, 'any-stale-slug', { backend: 'auto' });
+    assert.strictEqual(r.exit, 0, 'forget exits 0 when every backend is disabled');
+    assert.deepStrictEqual(r.report.forgotten, [], 'the exact fallback forgets nothing');
+    assert.ok(Array.isArray(r.report.skipped) && r.report.skipped.length > 0, 'skipped is recorded instead of blocking');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+// Spec 00141 AC5 & AC6: sdw-run Step 8 memory reconciliation — a delivered run
+// that fixes a listed trap with run evidence records it forgotten in Step 8
+// `memoryReconciliation` and later queries omit it; a backend failure is
+// recorded while delivery continues with its outcome unchanged.
+// Contract under test (the Step 8 implementation task owns sdw_ship_pr.cjs,
+// where Step 8 already delegates; the hook mirrors the constitution hook):
+//   reconcileStep8Memory(projectRoot, { fixed: [{ slug, evidence }], backend })
+//   -> { exit, memoryReconciliation: {
+//          forgotten: [{ backend, slug }],
+//          skipped: [{ backend, reason }],
+//          failed: [{ backend, slug?, reason }] } }
+// Rules pinned here:
+// - AC5: only a fixed entry carrying non-empty run evidence (a criterion or
+//   test reference from the delivering run) is forgotten; the report preserves
+//   the fixed list's declared order.
+// - AC5 boundary: a listed slug without run evidence stays active (skipped,
+//   retained) — forgetting requires evidence, never listing alone.
+// - AC6: a backend failure is recorded in `failed` and the call still exits 0,
+//   so delivery continues with its outcome unchanged.
+// Named consumer outside this spec's files: the sdw-run Step 8 hook reads
+// through queryTraps/queryMemory, so retired traps must stop appearing there.
+const sdwShipPr = require('../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');
+
+function reconcileOrThrow(root, options) {
+  assert.strictEqual(typeof sdwShipPr.reconcileStep8Memory, 'function',
+    'Step 8 exposes reconcileStep8Memory(projectRoot, { fixed, backend })');
+  return sdwShipPr.reconcileStep8Memory(root, options);
+}
+
+test('00141 AC5: reconcileStep8Memory forgets an evidenced fixed trap and later queries omit it', () => {
+  const root = setupRoot();
+  try {
+    const rec = memory.recordMemory(root,
+      { kind: 'trap', title: 'Delivered run retires this trap', avoid: 'Stale consult noise', action: 'Forget on delivery' },
+      { backend: 'traps' });
+    assert.strictEqual(rec.exit, 0);
+    const slug = rec.report.slug;
+    assert.ok(trapsHasSlug(root, slug), 'the trap exists before reconciliation');
+
+    const r = reconcileOrThrow(root, {
+      fixed: [{ slug, evidence: 'AC1 verified by tests/sdw_memory.test.cjs' }],
+      backend: 'traps'
+    });
+    assert.strictEqual(r.exit, 0, 'reconciliation exits 0 when the trap is forgotten');
+    assert.deepStrictEqual(r.memoryReconciliation.forgotten, [{ backend: 'traps', slug }],
+      'forgotten pins the backend and slug');
+    assert.deepStrictEqual(r.memoryReconciliation.failed, [], 'nothing fails on the happy path');
+    assert.strictEqual(trapsHasSlug(root, slug), false, 'the traps row is gone after reconciliation');
+
+    // The Step 8 consumer surface: retired traps stop appearing in later queries.
+    assert.strictEqual(memory.queryMemory(root, 'Delivered run retires', { backend: 'traps' }).hints
+      .filter((h) => h.slug === slug).length, 0, 'queryMemory omits the reconciled trap');
+    assert.strictEqual(memory.queryTraps({ root, slug: 'Delivered run retires' })
+      .filter((h) => h.slug === slug).length, 0, 'queryTraps omits the reconciled trap');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00141 AC5: declared order is preserved across multiple evidenced fixed traps', () => {
+  const root = setupRoot();
+  try {
+    const slugs = [];
+    for (const title of ['First fixed trap', 'Second fixed trap']) {
+      const rec = memory.recordMemory(root,
+        { kind: 'trap', title, avoid: 'A', action: 'B' },
+        { backend: 'traps' });
+      assert.strictEqual(rec.exit, 0);
+      slugs.push(rec.report.slug);
+    }
+    const r = reconcileOrThrow(root, {
+      fixed: slugs.map((slug) => ({ slug, evidence: 'AC1 verified by tests/sdw_memory.test.cjs' })),
+      backend: 'traps'
+    });
+    assert.strictEqual(r.exit, 0);
+    assert.deepStrictEqual(r.memoryReconciliation.forgotten.map((f) => f.slug), slugs,
+      'forgotten follows the fixed list declared order');
+    for (const slug of slugs) assert.strictEqual(trapsHasSlug(root, slug), false, `the ${slug} row is gone`);
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00141 AC5: a listed trap without run evidence stays active', () => {
+  const root = setupRoot();
+  try {
+    const rec = memory.recordMemory(root,
+      { kind: 'trap', title: 'Unevidenced listed trap', avoid: 'A', action: 'B' },
+      { backend: 'traps' });
+    assert.strictEqual(rec.exit, 0);
+    const slug = rec.report.slug;
+
+    // Negative case pins the exact fallback: forgotten is empty, never merely falsy.
+    const r = reconcileOrThrow(root, { fixed: [{ slug }], backend: 'traps' });
+    assert.strictEqual(r.exit, 0, 'an unevidenced listing still exits 0');
+    assert.deepStrictEqual(r.memoryReconciliation.forgotten, [], 'the exact fallback forgets nothing without evidence');
+    assert.strictEqual(r.memoryReconciliation.skipped.length, 1, 'the unevidenced listing is recorded as skipped');
+    assert.match(r.memoryReconciliation.skipped[0].reason, /evidence/i, 'the skip reason names the missing evidence');
+    assert.strictEqual(trapsHasSlug(root, slug), true, 'the trap stays active without run evidence');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00141 AC5: repeated reconciliation after success records skipped with exit 0', () => {
+  const root = setupRoot();
+  try {
+    const rec = memory.recordMemory(root,
+      { kind: 'trap', title: 'Twice reconciled trap', avoid: 'A', action: 'B' },
+      { backend: 'traps' });
+    assert.strictEqual(rec.exit, 0);
+    const fixed = [{ slug: rec.report.slug, evidence: 'AC1 verified by tests/sdw_memory.test.cjs' }];
+    const first = reconcileOrThrow(root, { fixed, backend: 'traps' });
+    assert.strictEqual(first.exit, 0);
+    assert.strictEqual(first.memoryReconciliation.forgotten.length, 1);
+
+    // Failure-after-success: the repeat records a skip, never throws.
+    const second = reconcileOrThrow(root, { fixed, backend: 'traps' });
+    assert.strictEqual(second.exit, 0, 'a repeated reconciliation still exits 0');
+    assert.deepStrictEqual(second.memoryReconciliation.forgotten, [], 'nothing is forgotten twice');
+    assert.strictEqual(second.memoryReconciliation.skipped.length, 1, 'the repeat is recorded as skipped');
+    assert.match(second.memoryReconciliation.skipped[0].reason, /no record|not found|nothing to forget|already forgotten/i);
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00141 AC5 legacy: a hand-written traps row with run evidence is forgotten at delivery', () => {
+  const root = setupRoot();
+  try {
+    fs.mkdirSync(path.join(root, '.sdw', 'memory'), { recursive: true });
+    fs.writeFileSync(path.join(root, '.sdw', 'memory', 'traps.md'),
+      '# Anti-Regression Traps Log\n\n| Slug | Title | Layer | Avoid | Action | Date |\n|---|---|---|---|---|---|\n| legacy-fixed-row | Legacy row | general | Old habit | New habit | 2025-01-01 |\n', 'utf8');
+    const r = reconcileOrThrow(root, {
+      fixed: [{ slug: 'legacy-fixed-row', evidence: 'AC3 verified by tests/sdw_memory.test.cjs' }],
+      backend: 'traps'
+    });
+    assert.strictEqual(r.exit, 0, 'a legacy row with evidence reconciles cleanly');
+    assert.deepStrictEqual(r.memoryReconciliation.forgotten, [{ backend: 'traps', slug: 'legacy-fixed-row' }]);
+    assert.strictEqual(trapsHasSlug(root, 'legacy-fixed-row'), false, 'the legacy row is gone');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00141 AC6: a backend failure is recorded and delivery continues with exit 0', () => {
+  const root = setupRoot();
+  try {
+    const r = reconcileOrThrow(root, {
+      fixed: [{ slug: 'any-fixed-slug', evidence: 'AC1 verified by tests/sdw_memory.test.cjs' }],
+      backend: 'nope'
+    });
+    // Negative case pins the exact fallback from the forget surface.
+    assert.strictEqual(r.exit, 0, 'a backend failure still exits 0 so delivery continues');
+    assert.deepStrictEqual(r.memoryReconciliation.forgotten, [], 'the exact fallback forgets nothing on backend failure');
+    assert.strictEqual(r.memoryReconciliation.failed.length, 1, 'the backend failure is recorded');
+    assert.strictEqual(r.memoryReconciliation.failed[0].reason,
+      'unknown backend "nope" (expected auto|ws-memo|traps|files|all)',
+      'the failure pins the exact backend error');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00141 AC4 CLI: forget exits 0 with skipped recorded when backends are disabled', () => {
+  const root = setupRoot();
+  try {
+    fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
+      memory: { backends: { wsMemo: false, traps: false, files: false, constitution: false, history: false } }
+    }), 'utf8');
+    const r = runForgetCli(root, ['forget', 'any-stale-slug', '--json'], { SDW_MEMORY_NO_MEMO: '1' });
+    assert.strictEqual(r.status, 0, `CLI forget exits 0 on a fully skipped run: ${r.stderr}`);
+    assert.match(r.stdout, /skipped/, 'the CLI output reports skipped');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+// Spec 00141 AC7: forgetting requires passing criterion or test evidence from
+// the delivering run — no trap is forgotten on topic similarity alone.
+// reconcileStep8Memory only forgets fixed entries carrying non-empty string
+// evidence; a topically similar trap that is not listed with evidence stays
+// active and keeps appearing in later queries.
+test('00141 AC7: a topic-similar trap not listed in fixed stays active after reconciliation', () => {
+  const root = setupRoot();
+  try {
+    const recA = memory.recordMemory(root,
+      { kind: 'trap', title: 'AC7 similar topic listed trap', avoid: 'A', action: 'B' },
+      { backend: 'traps' });
+    const recB = memory.recordMemory(root,
+      { kind: 'trap', title: 'AC7 similar topic unlisted trap', avoid: 'A', action: 'B' },
+      { backend: 'traps' });
+    assert.strictEqual(recA.exit, 0);
+    assert.strictEqual(recB.exit, 0);
+    const listed = recA.report.slug;
+    const similar = recB.report.slug;
+
+    const r = reconcileOrThrow(root, {
+      fixed: [{ slug: listed, evidence: 'AC7 verified by tests/sdw_memory.test.cjs' }],
+      backend: 'traps'
+    });
+    assert.strictEqual(r.exit, 0, 'reconciliation exits 0');
+    assert.deepStrictEqual(r.memoryReconciliation.forgotten, [{ backend: 'traps', slug: listed }],
+      'only the evidenced listed trap is forgotten');
+    assert.strictEqual(trapsHasSlug(root, listed), false, 'the listed trap is gone');
+    assert.strictEqual(trapsHasSlug(root, similar), true, 'the similar but unlisted trap stays active');
+
+    // Named consumer surface: the unlisted trap keeps appearing in later queries.
+    const q = memory.queryMemory(root, 'AC7 similar topic', { backend: 'traps' });
+    assert.ok(q.hints.some((h) => h.slug === similar), 'queryMemory still returns the similar unlisted trap');
+    assert.strictEqual(memory.queryTraps({ root, slug: 'AC7 similar topic' })
+      .filter((h) => h.slug === similar).length, 1, 'queryTraps still returns the similar unlisted trap');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00141 AC7: similarity-shaped entries without run evidence forget nothing (exact fallback)', () => {
+  const root = setupRoot();
+  try {
+    const rec = memory.recordMemory(root,
+      { kind: 'trap', title: 'AC7 similarity only trap', avoid: 'A', action: 'B' },
+      { backend: 'traps' });
+    assert.strictEqual(rec.exit, 0);
+    const slug = rec.report.slug;
+    const trapsFile = path.join(root, '.sdw', 'memory', 'traps.md');
+    const snapshot = fs.readFileSync(trapsFile, 'utf8');
+
+    // Multi-attempt with distinct evidence defects: missing, empty, blank,
+    // non-string, and a bare topic string carrying no evidence at all.
+    const r = reconcileOrThrow(root, {
+      fixed: [
+        { slug },
+        { slug, evidence: '' },
+        { slug, evidence: '   ' },
+        { slug, evidence: 42 },
+        slug
+      ],
+      backend: 'traps'
+    });
+    assert.strictEqual(r.exit, 0, 'evidence-free listings still exit 0');
+    assert.deepStrictEqual(r.memoryReconciliation.forgotten, [], 'the exact fallback forgets nothing without evidence');
+    assert.deepStrictEqual(r.memoryReconciliation.failed, [], 'nothing fails on the similarity-only path');
+    assert.strictEqual(r.memoryReconciliation.skipped.length, 5, 'every evidence-free listing is recorded as skipped');
+    for (const skipped of r.memoryReconciliation.skipped) {
+      assert.match(skipped.reason, /evidence/i, 'each skip reason names the missing evidence');
+    }
+    assert.strictEqual(fs.readFileSync(trapsFile, 'utf8'), snapshot, 'the traps store is unchanged without evidence');
+    assert.strictEqual(trapsHasSlug(root, slug), true, 'the trap stays active on similarity alone');
+    assert.strictEqual(memory.queryTraps({ root, slug: 'AC7 similarity only' })
+      .filter((h) => h.slug === slug).length, 1, 'queryTraps still returns the unevidenced trap');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00141 AC7 legacy: a hand-written similar-topic row survives an empty fixed list', () => {
+  const root = setupRoot();
+  try {
+    fs.mkdirSync(path.join(root, '.sdw', 'memory'), { recursive: true });
+    fs.writeFileSync(path.join(root, '.sdw', 'memory', 'traps.md'),
+      '# Anti-Regression Traps Log\n\n| Slug | Title | Layer | Avoid | Action | Date |\n|---|---|---|---|---|---|\n| legacy-similar-row | Legacy similar topic | general | Old habit | New habit | 2025-01-01 |\n', 'utf8');
+    const r = reconcileOrThrow(root, { fixed: [], backend: 'traps' });
+    assert.strictEqual(r.exit, 0, 'an empty fixed list exits 0');
+    assert.deepStrictEqual(r.memoryReconciliation.forgotten, [], 'the exact fallback forgets nothing');
+    assert.deepStrictEqual(r.memoryReconciliation.skipped, [], 'nothing is skipped when nothing is listed');
+    assert.deepStrictEqual(r.memoryReconciliation.failed, [], 'nothing fails when nothing is listed');
+    assert.strictEqual(trapsHasSlug(root, 'legacy-similar-row'), true, 'the legacy row stays active');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
diff --git a/tests/sdw_spec.test.cjs b/tests/sdw_spec.test.cjs
index ec971fd..2440e76 100644
--- a/tests/sdw_spec.test.cjs
+++ b/tests/sdw_spec.test.cjs
@@ -928,6 +928,245 @@ test('00080 AC11: invalid sourceIssue or sourceRepo shapes are rejected with the
   }
 });
 
+// Spec 00141 AC1 & AC2: every specification ends with memory reconciliation.
+// The scaffold (new/import) must emit ## Memory Reconciliation as the final
+// section with Consulted / Fixed by this spec / Not fixed parts; a draft
+// missing the section must fail authoring validation while pre-rule
+// implemented history stays valid.
+const SPEC_00141_PATH = path.join(__dirname, '..', '.sdw', 'specs', '00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory.md');
+
+function finalTopHeading(text) {
+  const heads = [...String(text || '').matchAll(/^## (.+?)\s*$/gm)].map((m) => `## ${m[1].trim()}`);
+  return heads.length ? heads[heads.length - 1] : '';
+}
+
+function memoryReconciliationBody(text) {
+  const start = String(text || '').search(/^## Memory Reconciliation\s*$/m);
+  assert.ok(start >= 0, 'expected a ## Memory Reconciliation section');
+  return String(text || '').slice(start);
+}
+
+function stripMemoryReconciliation(text) {
+  const start = String(text || '').search(/^## Memory Reconciliation\s*$/m);
+  assert.ok(start >= 0, 'fixture carries a ## Memory Reconciliation section to strip');
+  return String(text || '').slice(0, start).replace(/\s+$/, '') + '\n';
+}
+
+function withSpecStatus(text, status) {
+  assert.ok(/^status: .+$/m.test(text), 'fixture carries a status frontmatter key');
+  return String(text || '').replace(/^status: .+$/m, `status: ${status}`);
+}
+
+test('00141 AC1: synthesizeCanonicalSpec ends with a Memory Reconciliation final section', () => {
+  const { synthesizeCanonicalSpec } = require('../skills/sdw-spec/scripts/spec_creator.cjs');
+  const out = synthesizeCanonicalSpec({
+    slug: '00001-demo',
+    title: 'Demo',
+    description: 'Demo text.',
+    acceptanceCriteria: ['The system shall demo.']
+  });
+  assert.equal(finalTopHeading(out), '## Memory Reconciliation', 'the final section names Memory Reconciliation');
+  const body = memoryReconciliationBody(out);
+  for (const part of ['Consulted', 'Fixed by this spec', 'Not fixed']) {
+    assert.match(body, new RegExp(part), `final section carries a "${part}" part`);
+  }
+});
+
+test('00141 AC1: sdw-spec new writes Memory Reconciliation as the final section', () => {
+  const { tmpDir } = setupTestWorkspace();
+  try {
+    const created = createNewSpec('Memory reconciliation demo\n- The system shall reconcile memory.', { root: tmpDir, title: 'Memory Demo' });
+    const content = fs.readFileSync(created.filePath, 'utf8');
+    assert.equal(finalTopHeading(content), '## Memory Reconciliation', 'the written spec ends with Memory Reconciliation');
+    const body = memoryReconciliationBody(content);
+    for (const part of ['Consulted', 'Fixed by this spec', 'Not fixed']) {
+      assert.match(body, new RegExp(part), `written spec carries a "${part}" part`);
+    }
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00141 AC1: sdw-spec import writes Memory Reconciliation as the final section', async () => {
+  const { tmpDir } = setupTestWorkspace();
+  try {
+    const mockProvider = {
+      async fetchWorkItem(id) {
+        return {
+          id: String(id),
+          title: 'Memory reconciliation import',
+          description: 'Imported tracker item.',
+          acceptanceCriteria: ['The system shall reconcile memory.'],
+          source: 'github',
+          url: `https://github.com/org/repo/issues/${id}`,
+          state: 'open',
+          tags: []
+        };
+      },
+      async queryWorkItems() {
+        return [];
+      }
+    };
+    const imported = await importRemoteSpec({
+      root: tmpDir,
+      provider: 'github',
+      id: '211',
+      scmProvider: mockProvider
+    });
+    const content = fs.readFileSync(imported.filePath, 'utf8');
+    assert.equal(finalTopHeading(content), '## Memory Reconciliation', 'the imported spec ends with Memory Reconciliation');
+    const body = memoryReconciliationBody(content);
+    for (const part of ['Consulted', 'Fixed by this spec', 'Not fixed']) {
+      assert.match(body, new RegExp(part), `imported spec carries a "${part}" part`);
+    }
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00141 AC2: draft without Memory Reconciliation fails authoring; frozen implemented history still passes', () => {
+  const full = fs.readFileSync(SPEC_00141_PATH, 'utf8');
+  assert.equal(finalTopHeading(full), '## Memory Reconciliation', 'the 00141 fixture ends with the section');
+  const stripped = withSpecStatus(stripMemoryReconciliation(full), 'draft');
+
+  // Read-only input: validation reports without mutating its input.
+  const snapshot = stripped;
+  const first = validate(stripped, { mode: 'authoring' });
+  assert.equal(stripped, snapshot, 'validate leaves its input unchanged');
+
+  // Negative case pins the exact fallback: ok is false, never merely falsy.
+  assert.equal(first.ok, false, 'a draft missing the section fails authoring validation');
+  assert.ok(
+    first.errors.some((e) => String(e.message).includes('Memory Reconciliation')),
+    `the failure names Memory Reconciliation: ${JSON.stringify(first.errors.map((e) => e.message))}`
+  );
+
+  // Repeated attempts are deterministic: same input, same error codes.
+  const second = validate(stripped, { mode: 'authoring' });
+  assert.equal(second.ok, false, 'a repeated authoring attempt still fails');
+  assert.deepEqual(
+    second.errors.map((e) => e.code).sort(),
+    first.errors.map((e) => e.code).sort(),
+    'repeated attempts report identical error codes'
+  );
+
+  // Legacy record predating the marker: the same body as implemented history
+  // stays valid and is not retroactively invalidated.
+  const frozen = withSpecStatus(stripMemoryReconciliation(full), 'implemented');
+  const frozenRes = validate(frozen, { mode: 'authoring' });
+  assert.equal(frozenRes.ok, true, `a pre-rule implemented spec without the section still passes: ${JSON.stringify(frozenRes.errors)}`);
+});
+
+test('00141 AC1/AC2 consumer: spec 00141 keeps its final section and passes authoring', () => {
+  const content = fs.readFileSync(SPEC_00141_PATH, 'utf8');
+  assert.equal(finalTopHeading(content), '## Memory Reconciliation', 'spec 00141 ends with the section');
+  const body = memoryReconciliationBody(content);
+  for (const part of ['Consulted', 'Fixed by this spec', 'Not fixed']) {
+    assert.match(body, new RegExp(part), `spec 00141 carries a "${part}" part`);
+  }
+  const res = validate(content, { mode: 'authoring' });
+  assert.equal(res.ok, true, `spec 00141 passes authoring validation: ${JSON.stringify(res.errors)}`);
+});
+
+// Spec 00141 AC5 (spec side): the Fixed-by-this-spec declaration is the
+// reconciliation candidate list the Step 8 hook consumes. A delivered run that
+// fixes those listed traps with run evidence records them forgotten in Step 8
+// `memoryReconciliation`, in the section's declared order, and later queries
+// omit them. (The Step 8 implementation task owns reconcileStep8Memory in
+// sdw_ship_pr.cjs, where Step 8 already delegates; the hook mirrors the
+// constitution hook beside it.)
+function fixedByThisSpecSlugs(text) {
+  const body = memoryReconciliationBody(text);
+  const start = body.search(/^-\s*Fixed by this spec:/m);
+  assert.ok(start >= 0, 'expected a "Fixed by this spec" part');
+  const rest = body.slice(start);
+  const end = rest.search(/^-\s*Not fixed:/m);
+  const section = end >= 0 ? rest.slice(0, end) : rest;
+  return [...section.matchAll(/-\s*([a-z0-9][a-z0-9-]*)/g)].map((m) => m[1]);
+}
+
+test('00141 AC5: Fixed-by-this-spec slugs reconcile at delivery in declared order', () => {
+  const { tmpDir } = setupTestWorkspace();
+  try {
+    const specText = `---
+id: "999"
+slug: 00999-memory-demo
+title: "Memory demo"
+source: local
+status: draft
+specDate: 2026-12-15
+---
+# Specification — Memory demo
+## Description
+Demo.
+## Acceptance Criteria
+- AC1: The system shall demo.
+## Notes
+None.
+## Out of Scope
+| Feature | Reason |
+|---|---|
+| Extra | Out of scope |
+## Assumptions & Open Questions
+| Assumption | Chosen default | Rationale | Confirmed |
+|---|---|---|---|
+| Default | Value | Sound rationale | y |
+## Definition of Ready (DoR)
+| Readiness Item | Requirement | Verification Method |
+|---|---|---|
+| Ready | Valid | Check |
+## Validation & Observation Notes
+### Telemetry & Observable Signals
+- Signals
+### Negative & Failing Test Scenarios
+- None
+## Memory Reconciliation
+- Consulted: n/a because this demo consults nothing.
+- Fixed by this spec:
+  - alpha-fixed-trap
+  - beta-fixed-trap
+- Not fixed: n/a because nothing else was consulted.
+`;
+    const slugs = fixedByThisSpecSlugs(specText);
+    assert.deepEqual(slugs, ['alpha-fixed-trap', 'beta-fixed-trap'],
+      'the Fixed declaration yields candidates in declared order');
+
+    const memory = require('../skills/sdw-memory/scripts/sdw_memory.cjs');
+    for (const slug of slugs) {
+      fs.mkdirSync(path.join(tmpDir, '.sdw', 'memory'), { recursive: true });
+      const trapsFile = path.join(tmpDir, '.sdw', 'memory', 'traps.md');
+      if (!fs.existsSync(trapsFile)) {
+        fs.writeFileSync(trapsFile,
+          '# Anti-Regression Traps Log\n\n| Slug | Title | Layer | Avoid | Action | Date |\n|---|---|---|---|---|---|\n', 'utf8');
+      }
+      const title = slug.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
+      const rec = memory.recordMemory(tmpDir,
+        { kind: 'trap', title, avoid: 'Stale consult noise', action: 'Forget on delivery' },
+        { backend: 'traps' });
+      assert.equal(rec.exit, 0, `trap ${slug} is recorded before reconciliation`);
+      assert.equal(rec.report.slug, slug, `the recorded slug matches the declared slug ${slug}`);
+    }
+
+    const sdwShipPr = require('../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');
+    assert.equal(typeof sdwShipPr.reconcileStep8Memory, 'function',
+      'Step 8 exposes reconcileStep8Memory(projectRoot, { fixed, backend })');
+    const r = sdwShipPr.reconcileStep8Memory(tmpDir, {
+      fixed: slugs.map((slug) => ({ slug, evidence: 'AC1 verified by tests/sdw_spec.test.cjs' })),
+      backend: 'traps'
+    });
+    assert.equal(r.exit, 0, 'reconciliation exits 0 when the declared traps are forgotten');
+    assert.deepEqual(r.memoryReconciliation.forgotten.map((f) => f.slug), slugs,
+      'forgotten follows the Fixed declaration order');
+    for (const slug of slugs) {
+      const q = memory.queryMemory(tmpDir, slug.replace(/-/g, ' '), { backend: 'traps' });
+      assert.equal(q.hints.filter((h) => h.slug === slug).length, 0,
+        `later queries omit the reconciled trap ${slug}`);
+    }
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
 test('00082 AC1: index.specs.md round-trip preserves pipe-bearing titles across init, sync, and status', () => {
   const { tmpDir, specsDir } = setupTestWorkspace();
   try {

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
