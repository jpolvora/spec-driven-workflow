# Conformance judge — 00155-harness-autoload-refusals-doctor-warning

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (6)
- AC1: If `autoload-apply` targets a file with a semantic reference but no marker or a path escaping the project root, then the system shall refuse with a non-zero exit naming the reason and shall write nothing.
- AC2: When `sdw-config check` runs in a consumer project with no router reference in any candidate file, the system shall warn `autoload-not-configured` with the optional remediation and shall keep its exit code and all other findings unchanged.
- AC3: The canonical snippet text shall exist in exactly one place under `skills/sdw-config/`, `consumer_agents_setup.md` shall link to it instead of carrying a second copy, and the routing-protocol summary duplicated there shall be removed or reduced to a link to the router.
- AC4: The implementation shall update install documentation so the optional autoload step appears after `sdw-config init` and before `sdw-doctor check` in README Quickstart and section 5 `sdw-config` usage, the website install section, and the `FEATURES.md` `sdw-config` entry, and each mention shall state that skipping is supported.
- AC5: The system shall add the terms "harness instruction file" and "autoload block" to `GLOSSARY.md` and shall keep `sdw-config` Tier 1 within its 120-line budget and zero runtime dependencies (Node 22 standard library only).
- AC6: If skill descriptions change, then the system shall regenerate the website skills-data island with `node scripts/build-site.cjs` (never hand-edit it) and shall run `tests/sdw_site.test.cjs` and `tests/sdw_site_interactions.test.cjs` before delivery.

## Code diff (9 file(s), 44569 byte(s))

### Touched files
- FEATURES.md
- GLOSSARY.md
- README.md
- docs/index.html
- skills/sdw-config/scripts/sdw_config.cjs
- skills/sdw-router/references/consumer_agents_setup.md
- tests/sdw_config.test.cjs
- tests/sdw_site.test.cjs
- tests/sdw_site_interactions.test.cjs

```diff
diff --git a/FEATURES.md b/FEATURES.md
index 78ae075..2b2a63f 100644
--- a/FEATURES.md
+++ b/FEATURES.md
@@ -84,6 +84,7 @@
 *Zero-config defaults paired with enterprise-grade customization.*
 
 - **Automated Workspace Scaffolding (`init`):** Bootstraps consumer repositories with canonical `.sdw/` directory trees, baseline `config.json`, and directory documentation.
+- **Optional Session-Start Routing:** The recommended order after `sdw-config init` is the optional `autoload-plan` step (read-only; `autoload-apply` runs only after explicit confirmation of the target harness instruction file), then `sdw-doctor check`; skipping the optional autoload step is supported, with the manual fallback in `consumer_agents_setup.md`.
 - **Schema-Synced Defaults (`sync`):** Adds every absent schema-defaulted key to `config.json` while preserving every existing value, and refuses to overwrite a `config.json` that is not a JSON object.
 - **Dynamic Token Resolution (`parse`):** Seamlessly substitutes environment tokens (such as `{projectRoot}`) across paths on Windows and POSIX systems.
 - **JSON Schema Validation Gate (`check`):** Validates workspace configuration against `config.schema.json` to prevent invalid configurations from halting agent workflows.
diff --git a/GLOSSARY.md b/GLOSSARY.md
index 4ff7124..6fdec4f 100644
--- a/GLOSSARY.md
+++ b/GLOSSARY.md
@@ -100,6 +100,8 @@ Spec-Driven Workflow is **opinionated**: the words below mean what this project
 | **Harness-agnostic** | No dependency on a specific agent runtime, vendor, IDE, or proprietary API; everything works through files, CLI, and standard formats. | *Agent-agnostic*, *vendor-neutral*. Not "works without an agent". |
 | **Skill** | A reusable package with `SKILL.md` (Tier 1 instructions), optional `references/*.md` (Tier 2), and deterministic `scripts/*.cjs` (Tier 3). | *Agent skill*. Not a plugin and not a prompt fragment. |
 | **Router (`sdw-router`)** | The always-loaded dispatcher that maps intent to a skill or passes through. | *Front door*, *dispatcher*. Not the orchestrator. |
+| **Harness instruction file** | A consumer project's agent instruction file that a harness loads at session start (for example `AGENTS.md`, `CLAUDE.md`, or `.cursor/rules/*.mdc`); the file that receives the optional autoload block when the consumer confirms placement. | *Instruction file*. Not SDW-owned guidance and not a machine-global loader file beyond the project. |
+| **Autoload block** | The marked (`sdw-autoload:start` / `sdw-autoload:end`) router snippet inserted into a harness instruction file by `sdw-config autoload-apply` after explicit confirmation; a rerun replaces only the block body. A hand-written semantic router reference without markers is not an autoload block and is never rewritten by SDW. | *Marker block*, *session-start routing block*. Not a hand-written router reference. |
 | **Config (`.sdw/config.json`)** | The per-project settings file, validated against `config.schema.json`. | *Workspace config*. Not agent preferences. |
 
 ---
diff --git a/README.md b/README.md
index 7fff8a8..6120444 100644
--- a/README.md
+++ b/README.md
@@ -38,6 +38,11 @@ npx skills add jpolvora/spec-driven-workflow --all
 
 # Initialize the .sdw/ workspace and verify the installation
 node .agents/skills/sdw-config/scripts/sdw_config.cjs init
+
+# Optional: route skills at session start (read-only plan; apply only after
+# confirmation; skipping is supported)
+node .agents/skills/sdw-config/scripts/sdw_config.cjs autoload-plan
+
 node .agents/skills/sdw-doctor/scripts/sdw_doctor.cjs check
 ```
 
@@ -364,6 +369,10 @@ The `sdw-config` skill manages the `.sdw/` workspace infrastructure:
 # Initialize .sdw/ structure in current or target repository
 node skills/sdw-config/scripts/sdw_config.cjs init [--root <path>] [--force]
 
+# Optional session-start autoload: read-only plan (apply only after confirmation; skipping is supported)
+node skills/sdw-config/scripts/sdw_config.cjs autoload-plan [--root <path>] [--json]
+# Next step: verify the installation with sdw-doctor check (following section)
+
 # Add absent schema-defaulted keys without overwriting existing values
 node skills/sdw-config/scripts/sdw_config.cjs sync [--root <path>] [--json]
 
diff --git a/docs/index.html b/docs/index.html
index 12b0c10..66228d0 100644
--- a/docs/index.html
+++ b/docs/index.html
@@ -650,6 +650,11 @@
         <code>node .agents/skills/sdw-config/scripts/sdw_config.cjs init</code>
         <button type="button" class="copy-btn" data-copy data-copy-text="node .agents/skills/sdw-config/scripts/sdw_config.cjs init" aria-label="Copy workspace init command">Copy</button>
       </div>
+      <div class="install-command-row">
+        <span class="install-command-label">Optional harness autoload (skipping supported)</span>
+        <code>node .agents/skills/sdw-config/scripts/sdw_config.cjs autoload-plan</code>
+        <button type="button" class="copy-btn" data-copy data-copy-text="node .agents/skills/sdw-config/scripts/sdw_config.cjs autoload-plan" aria-label="Copy optional autoload plan command">Copy</button>
+      </div>
       <div class="install-command-row">
         <span class="install-command-label">Verify installation</span>
         <code>node .agents/skills/sdw-doctor/scripts/sdw_doctor.cjs check</code>
diff --git a/skills/sdw-config/scripts/sdw_config.cjs b/skills/sdw-config/scripts/sdw_config.cjs
index fdab5a4..6b878c2 100644
--- a/skills/sdw-config/scripts/sdw_config.cjs
+++ b/skills/sdw-config/scripts/sdw_config.cjs
@@ -353,7 +353,8 @@ function parseArgs(args) {
     json: false,
     key: null,
     executor: null,
-    file: null
+    file: null,
+    unknownFlags: []
   };
 
   const positional = [];
@@ -389,6 +390,8 @@ function parseArgs(args) {
       result.file = arg.slice(7);
     } else if (!arg.startsWith('-')) {
       positional.push(arg);
+    } else {
+      result.unknownFlags.push(arg);
     }
   }
 
@@ -2102,6 +2105,11 @@ function findFirstH1Line(lines) {
 function cmdAutoloadApply(options) {
   const opts = typeof options === 'string' ? { file: options } : (options || {});
   const fileArg = opts.file || opts.path || opts.target || null;
+  if (Array.isArray(opts.unknownFlags) && opts.unknownFlags.length > 0) {
+    const forFile = typeof fileArg === 'string' && fileArg.trim() ? ` for ${normalizePath(fileArg.trim())}` : '';
+    console.error(`[sdw-config autoload-apply] refused: unknown flag ${opts.unknownFlags.join(' ')}${forFile}`);
+    return 1;
+  }
   if (!fileArg || typeof fileArg !== 'string' || !fileArg.trim()) {
     console.error('[sdw-config autoload-apply] --file <projectRelativePath> is required');
     return 1;
@@ -2113,13 +2121,32 @@ function cmdAutoloadApply(options) {
     console.error(`[sdw-config autoload-apply] refused: ${relPosix} is outside root ${normalizePath(targetRoot)}`);
     return 1;
   }
+  let skillsInfo;
+  try {
+    skillsInfo = resolveSkillsRoot({ root: targetRoot, skillsRoot: opts.skillsRoot });
+  } catch (err) {
+    console.error(`[sdw-config autoload-apply] refused: ${relPosix} skills root could not be resolved: ${err.message}`);
+    return 1;
+  }
+  if (!skillsInfo || skillsInfo.exists === false) {
+    const cause = skillsInfo && skillsInfo.error
+      ? skillsInfo.error
+      : `no skills root resolved under ${normalizePath(targetRoot)}`;
+    console.error(`[sdw-config autoload-apply] refused: ${relPosix} skills root could not be resolved: ${cause}`);
+    return 1;
+  }
+  const skillsRoot = skillsInfo.skillsRoot;
+  const skillsMode = skillsInfo.mode;
+  // 00155 AC1: a semantic reference without a paired marker block is
+  // hand-written guidance; refuse instead of silently editing it.
+  const scan = scanAutoloadCandidate(targetRoot, relPosix);
+  if (scan.alreadyConfigured === 'semantic') {
+    const lines = scan.lineNumbers.length > 0 ? ` (lines ${scan.lineNumbers.join(', ')})` : '';
+    console.error(`[sdw-config autoload-apply] refused: ${relPosix} has a semantic sdw-router reference without an sdw-autoload marker${lines}; refusing to edit hand-written guidance`);
+    return 1;
+  }
   let snippet;
-  let skillsRoot;
-  let skillsMode;
   try {
-    const skillsInfo = resolveSkillsRoot({ root: targetRoot, skillsRoot: opts.skillsRoot });
-    skillsRoot = skillsInfo ? skillsInfo.skillsRoot : normalizePath(path.join(targetRoot, '.agents', 'skills'));
-    skillsMode = skillsInfo ? skillsInfo.mode : 'local';
     snippet = renderAutoloadSnippet(skillsRoot, skillsMode);
   } catch (err) {
     console.error(`[sdw-config autoload-apply] ${err.message}`);
@@ -2766,6 +2793,14 @@ function cmdCheck(options) {
     errors.push('No valid skills directory found on disk (checked project-local and global $HOME/.agents/skills).');
   }
 
+  // 00155 AC2: warn (never fail) when no candidate references the router.
+  // Reuses the init-hint scan so upstream semantic references stay silent.
+  if (!candidateReferencesRouter(targetRoot)) {
+    const warning = 'autoload-not-configured: sdw-config autoload-plan (optional)';
+    warnings.push(warning);
+    if (!options.json) console.log(`[sdw-config check] Warning: ${warning}`);
+  }
+
   const result = {
     valid,
     root: normalizePath(targetRoot),
diff --git a/skills/sdw-router/references/consumer_agents_setup.md b/skills/sdw-router/references/consumer_agents_setup.md
index 07ac3b2..3b24196 100644
--- a/skills/sdw-router/references/consumer_agents_setup.md
+++ b/skills/sdw-router/references/consumer_agents_setup.md
@@ -17,23 +17,9 @@ By autoloading only `sdw-router`, consumer projects gain intelligent routing acr
 
 ---
 
-## 2. Copy-Paste Setup for Consumer `AGENTS.md`
+## 2. Setup for Consumer `AGENTS.md`
 
-Add the following section to your repository's root `AGENTS.md` (or `.agents/AGENTS.md`):
-
-```markdown
-## Spec-Driven Workflow (SDW) Autoload
-
-This repository uses Spec-Driven Workflow for spec management, configuration, and implementation.
-
-- **Autoload SDW Router:** At the start of every session or when receiving task instructions, inspect and apply `@.agents/skills/sdw-router/SKILL.md` for vendored installs, or `@~/.agents/skills/sdw-router/SKILL.md` for hybrid/global installs. Replace the path with the resolved skills root for your topology.
-- **Routing Protocol:**
-  - Route configuration and environment inquiries to `sdw-config`.
-  - Route specification authoring, formatting, validation, and indexing to `sdw-spec`.
-  - Route specification implementation, orchestration, and delivery commits to `sdw-run`.
-  - Route deep working-tree code review, fix planning, and slash commands (`/sdw-code-review`) to `sdw-code-review`.
-  - Pass through general conversational or non-SDW code editing tasks without interception.
-```
+Add the canonical autoload block from [`skills/sdw-config/templates/autoload-block.md`](../../sdw-config/templates/autoload-block.md) to your repository's root `AGENTS.md` (or `.agents/AGENTS.md`), rendered for your installation topology. That file under `skills/sdw-config/` is the single snippet store; this guide links to it instead of carrying a second copy. For dispatch rules, see [`sdw-router/SKILL.md`](../../sdw-router/SKILL.md).
 
 ### Installation Topology & `{skillsRoot}` Resolution
 
diff --git a/tests/sdw_config.test.cjs b/tests/sdw_config.test.cjs
index 531125b..9a41de3 100644
--- a/tests/sdw_config.test.cjs
+++ b/tests/sdw_config.test.cjs
@@ -1812,5 +1812,452 @@ test('00157 round-3 CR-002 sweep: chained and nested dangling parents resolve, e
   }
 });
 
+// ---------------------------------------------------------------------------
+// 00155-harness-autoload-refusals-doctor-warning (split 00145-b of parent 00145):
+// refusal paths, check warning, snippet single-source. TDD-red: the AC1
+// refusal subset (semantic-only, escape/absolute, unknown flag, unresolved
+// skills root), the AC2 `autoload-not-configured` check warning, and the AC3
+// single-source link/dedup do not exist yet, so the red assertions below
+// must fail until the implementation lands. Contracts pinned:
+//   apply refusal: exit non-zero naming the reason, zero writes (content and
+//     mtime snapshot unchanged, no new files).
+//   check warning: prints exactly `autoload-not-configured` with remediation
+//     exactly `sdw-config autoload-plan (optional)`; exit code and all other
+//     findings unchanged; upstream (this repo, semantic refs) stays silent.
+//   snippet: exactly one canonical store under skills/sdw-config/;
+//     consumer_agents_setup.md links to it, carries no second copy, and the
+//     routing-protocol summary is removed or reduced to a router link.
+// Named consumer/producer outside the spec's own files: the consumer harness
+// loading the instruction file at session start, and this repo's own
+// AGENTS.md sections 5-6 shape (semantic, non-marker router + rules refs)
+// reused as the legacy semantic fixture below.
+// ---------------------------------------------------------------------------
+
+const { spawnSync: spawnSync00155 } = require('node:child_process');
+
+const SDW_CONFIG_CLI_00155 = path.join(__dirname, '..', 'skills', 'sdw-config', 'scripts', 'sdw_config.cjs');
+const AUTOLOAD_WARNING_00155 = 'autoload-not-configured';
+const AUTOLOAD_REMEDIATION_00155 = 'sdw-config autoload-plan (optional)';
+
+// Legacy semantic shape mirroring this repo's AGENTS.md sections 5-6: a
+// human-written, non-marker reference to the rules + router references.
+// Must be refused on apply (never overwritten) and detected read-only.
+const SEMANTIC_FIXTURE_00155 = `# Fixture harness instructions
+
+## 5. Rules
+
+Load \`skills/sdw-rules/SKILL.md\` plus \`interaction_modes.md\` before changing anything.
+
+## 6. Router
+
+Inspect and apply \`skills/sdw-router/SKILL.md\` for dispatch.
+`;
+
+function runCli00155(args, extraEnv) {
+  const env = { ...process.env };
+  delete env.NODE_TEST_CONTEXT;
+  if (extraEnv) Object.assign(env, extraEnv);
+  const res = spawnSync00155(process.execPath, [SDW_CONFIG_CLI_00155, ...args], { encoding: 'utf8', env });
+  assert.equal(res.error || null, null, `apply subprocess spawned cleanly: ${res.error}`);
+  return { code: res.status, stdout: res.stdout || '', stderr: res.stderr || '' };
+}
+
+function capture00155(fn) {
+  const lines = [];
+  const origLog = console.log;
+  const origErr = console.error;
+  console.log = (...a) => { lines.push(a.join(' ')); };
+  console.error = (...a) => { lines.push(a.join(' ')); };
+  try {
+    const code = fn();
+    return { code, output: lines.join('\n') };
+  } finally {
+    console.log = origLog;
+    console.error = origErr;
+  }
+}
+
+function snapshot00155(root) {
+  const entries = [];
+  const walk = (dir) => {
+    for (const name of fs.readdirSync(dir)) {
+      const full = path.join(dir, name);
+      const st = fs.statSync(full);
+      if (st.isDirectory()) { walk(full); continue; }
+      entries.push({ rel: path.relative(root, full), content: fs.readFileSync(full, 'utf8'), mtimeMs: st.mtimeMs });
+    }
+  };
+  walk(root);
+  entries.sort((a, b) => (a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0));
+  return entries;
+}
+
+function makeLocalSkills00155(root) {
+  for (const skill of ['sdw-router', 'sdw-rules']) {
+    const dir = path.join(root, '.agents', 'skills', skill);
+    fs.mkdirSync(dir, { recursive: true });
+    fs.writeFileSync(path.join(dir, 'SKILL.md'), `# ${skill}\n`, 'utf8');
+  }
+  return path.join(root, '.agents', 'skills');
+}
+
+test('00155 AC1: autoload-apply on a semantic-only file refuses naming the reason with zero writes', () => {
+  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00155-refuse-semantic-'));
+  try {
+    makeLocalSkills00155(tmpDir);
+    const agentsPath = path.join(tmpDir, 'AGENTS.md');
+    fs.writeFileSync(agentsPath, SEMANTIC_FIXTURE_00155, 'utf8');
+    const before = { content: fs.readFileSync(agentsPath, 'utf8'), mtimeMs: fs.statSync(agentsPath).mtimeMs };
+    const treeBefore = snapshot00155(tmpDir);
+    const res = runCli00155(['autoload-apply', '--file', 'AGENTS.md', '--root', tmpDir]);
+    assert.notEqual(res.code, 0, `semantic-only apply exits non-zero; stdout: ${res.stdout} stderr: ${res.stderr}`);
+    const detail = `${res.stdout}\n${res.stderr}`;
+    assert.ok(/refus/i.test(detail), `refusal names the refused action; got:\n${detail}`);
+    assert.ok(/semantic/i.test(detail), `refusal names the semantic reason exactly; got:\n${detail}`);
+    assert.ok(detail.includes('AGENTS.md'), `refusal names the target file; got:\n${detail}`);
+    assert.equal(fs.readFileSync(agentsPath, 'utf8'), before.content, 'semantic file content unchanged');
+    assert.equal(fs.statSync(agentsPath).mtimeMs, before.mtimeMs, 'semantic file mtime unchanged');
+    assert.deepEqual(snapshot00155(tmpDir), treeBefore, 'refusal writes no file (contents and mtimes unchanged)');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00155 AC1: autoload-apply escaping --root and absolute paths refuses naming the reason with nothing written', () => {
+  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00155-refuse-escape-'));
+  try {
+    makeLocalSkills00155(tmpDir);
+    const keepPath = path.join(tmpDir, 'AGENTS.md');
+    fs.writeFileSync(keepPath, '# Project\n\nClean.\n', 'utf8');
+    const keepBefore = { content: fs.readFileSync(keepPath, 'utf8'), mtimeMs: fs.statSync(keepPath).mtimeMs };
+    const treeBefore = snapshot00155(tmpDir);
+    const rel = runCli00155(['autoload-apply', '--file', '../outside.md', '--root', tmpDir]);
+    assert.notEqual(rel.code, 0, `root-escaping apply exits non-zero; stderr: ${rel.stderr}`);
+    assert.ok(/refus/i.test(`${rel.stdout}\n${rel.stderr}`), 'escape refusal names the refused action');
+    assert.ok(/outside root/i.test(`${rel.stdout}\n${rel.stderr}`),
+      `escape refusal names the outside-root reason exactly; got:\n${rel.stderr}`);
+    assert.ok(!fs.existsSync(path.join(path.dirname(tmpDir), 'outside.md')), 'nothing is written outside the root');
+    const absTarget = path.join(os.tmpdir(), `sdw-00155-abs-${process.pid}.md`);
+    try {
+      const abs = runCli00155(['autoload-apply', '--file', absTarget, '--root', tmpDir]);
+      assert.notEqual(abs.code, 0, `absolute-path apply exits non-zero; stderr: ${abs.stderr}`);
+      const absDetail = `${abs.stdout}\n${abs.stderr}`;
+      assert.ok(/refus/i.test(absDetail), 'absolute refusal names the refused action');
+      assert.ok(/outside root|absolute/i.test(absDetail),
+        `absolute refusal names the reason exactly (outside root or absolute); got:\n${absDetail}`);
+      assert.ok(!fs.existsSync(absTarget), 'absolute target is not created');
+    } finally {
+      try { fs.rmSync(absTarget, { force: true }); } catch (_) { /* absent is expected */ }
+    }
+    assert.equal(fs.readFileSync(keepPath, 'utf8'), keepBefore.content, 'inside-root file content unchanged');
+    assert.equal(fs.statSync(keepPath).mtimeMs, keepBefore.mtimeMs, 'inside-root file mtime unchanged');
+    assert.deepEqual(snapshot00155(tmpDir), treeBefore, 'escape refusals write nothing inside the root either');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00155 AC1: autoload-apply with an unknown flag or an unresolvable skills root refuses naming the cause', () => {
+  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00155-refuse-flags-'));
+  try {
+    makeLocalSkills00155(tmpDir);
+    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), '# Project\n\nClean.\n', 'utf8');
+    const treeBefore = snapshot00155(tmpDir);
+    const bogus = runCli00155(['autoload-apply', '--file', 'AGENTS.md', '--root', tmpDir, '--bogus-flag']);
+    assert.notEqual(bogus.code, 0, `unknown-flag apply exits non-zero; stderr: ${bogus.stderr}`);
+    const bogusDetail = `${bogus.stdout}\n${bogus.stderr}`;
+    assert.ok(/unknown|flag/i.test(bogusDetail), `unknown-flag refusal names the flag cause exactly; got:\n${bogusDetail}`);
+    assert.ok(bogusDetail.includes('--bogus-flag'), `unknown-flag refusal echoes the flag; got:\n${bogusDetail}`);
+    const missingSkills = path.join(tmpDir, 'no-such-skills');
+    const skills = runCli00155(['autoload-apply', '--file', 'AGENTS.md', '--root', tmpDir, '--skills-root', missingSkills]);
+    assert.notEqual(skills.code, 0, `unresolved-skills apply exits non-zero; stderr: ${skills.stderr}`);
+    assert.ok(/skills/i.test(`${skills.stdout}\n${skills.stderr}`),
+      `unresolved-skills refusal names the skills cause exactly; got:\n${skills.stderr}`);
+    assert.deepEqual(snapshot00155(tmpDir), treeBefore, 'flag/skills refusals write nothing');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00155 AC1 sequence: distinct refusal errors, failure-after-success, read-only input, and legacy record stay safe', () => {
+  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00155-refuse-seq-'));
+  try {
+    makeLocalSkills00155(tmpDir);
+    const agentsPath = path.join(tmpDir, 'AGENTS.md');
+    fs.writeFileSync(agentsPath, SEMANTIC_FIXTURE_00155, 'utf8');
+    const legacy = '# Project instructions\n\nLoad @.agents/skills/sdw-router/SKILL.md at session start.\n\nRouting protocol: apply sdw-rules before dispatching anything.\n';
+    const claudePath = path.join(tmpDir, 'CLAUDE.md');
+    fs.writeFileSync(claudePath, legacy, 'utf8');
+    const geminiPath = path.join(tmpDir, 'GEMINI.md');
+    fs.writeFileSync(geminiPath, '# Gemini notes\n\nUntouched.\n', 'utf8');
+    fs.chmodSync(geminiPath, 0o444);
+    const states = {
+      agents: { content: fs.readFileSync(agentsPath, 'utf8'), mtimeMs: fs.statSync(agentsPath).mtimeMs },
+      claude: { content: fs.readFileSync(claudePath, 'utf8'), mtimeMs: fs.statSync(claudePath).mtimeMs },
+      gemini: { content: fs.readFileSync(geminiPath, 'utf8'), mtimeMs: fs.statSync(geminiPath).mtimeMs }
+    };
+    // Attempt 1 (distinct error 1): semantic-only refusal.
+    const first = runCli00155(['autoload-apply', '--file', 'AGENTS.md', '--root', tmpDir]);
+    assert.notEqual(first.code, 0, 'attempt 1 (semantic) refuses');
+    // Attempt 2 (distinct error 2): path escape refusal.
+    const second = runCli00155(['autoload-apply', '--file', '../outside.md', '--root', tmpDir]);
+    assert.notEqual(second.code, 0, 'attempt 2 (escape) refuses');
+    assert.ok(/outside root/i.test(`${second.stdout}\n${second.stderr}`),
+      'attempt 2 names its own escape reason, not the attempt-1 reason');
+    // Failure-after-success: a confirmed clean write lands, then a later
+    // refusal on another file leaves the successful file byte-identical.
+    fs.writeFileSync(path.join(tmpDir, '.cursorrules'), 'rules\n', 'utf8');
+    const ok = runCli00155(['autoload-apply', '--file', '.cursorrules', '--root', tmpDir]);
+    assert.equal(ok.code, 0, `clean apply succeeds; stderr: ${ok.stderr}`);
+    const landed = fs.readFileSync(path.join(tmpDir, '.cursorrules'), 'utf8');
+    assert.ok(landed.includes('<!-- sdw-autoload:start -->'), 'clean apply lands the marker block');
+    const third = runCli00155(['autoload-apply', '--file', 'CLAUDE.md', '--root', tmpDir]);
+    assert.notEqual(third.code, 0, 'attempt 3 (legacy semantic) refuses after the success');
+    assert.equal(fs.readFileSync(path.join(tmpDir, '.cursorrules'), 'utf8'), landed,
+      'failure-after-success: the landed file is byte-identical after the later refusal');
+    // Legacy semantic record and read-only input are untouched throughout.
+    assert.equal(fs.readFileSync(agentsPath, 'utf8'), states.agents.content, 'semantic target content unchanged');
+    assert.equal(fs.statSync(agentsPath).mtimeMs, states.agents.mtimeMs, 'semantic target mtime unchanged');
+    assert.equal(fs.readFileSync(claudePath, 'utf8'), states.claude.content, 'legacy semantic content unchanged');
+    assert.equal(fs.statSync(claudePath).mtimeMs, states.claude.mtimeMs, 'legacy semantic mtime unchanged');
+    assert.equal(fs.readFileSync(geminiPath, 'utf8'), states.gemini.content, 'read-only input content unchanged');
+    assert.equal(fs.statSync(geminiPath).mtimeMs, states.gemini.mtimeMs, 'read-only input mtime unchanged');
+    assert.ok(!fs.existsSync(path.join(path.dirname(tmpDir), 'outside.md')), 'no escape file after the sequence');
+  } finally {
+    try { fs.chmodSync(path.join(tmpDir, 'GEMINI.md'), 0o644); } catch (_) { /* already cleaned */ }
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00155 AC1 named-consumer: repo AGENTS.md sections 5-6 shape is semantic and a copied fixture is refused', () => {
+  const repoRoot = path.join(__dirname, '..');
+  const repoAgents = fs.readFileSync(path.join(repoRoot, 'AGENTS.md'), 'utf8');
+  assert.ok(/sdw-rules\/SKILL\.md/.test(repoAgents), 'repo AGENTS.md references the rules skill (semantic shape)');
+  assert.ok(/sdw-router\/SKILL\.md/.test(repoAgents), 'repo AGENTS.md references the router skill (semantic shape)');
+  assert.ok(!/<!--\s*sdw-autoload:start\s*-->/.test(repoAgents), 'repo AGENTS.md carries no marker block (semantic, not marker)');
+  // The consumer harness loads this shape at session start; copying it into
+  // a fixture and applying must refuse instead of silently editing it.
+  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00155-named-consumer-'));
+  try {
+    makeLocalSkills00155(tmpDir);
+    const harnessPath = path.join(tmpDir, 'AGENTS.md');
+    fs.writeFileSync(harnessPath, repoAgents, 'utf8');
+    const before = { content: fs.readFileSync(harnessPath, 'utf8'), mtimeMs: fs.statSync(harnessPath).mtimeMs };
+    const res = runCli00155(['autoload-apply', '--file', 'AGENTS.md', '--root', tmpDir]);
+    assert.notEqual(res.code, 0, `harness-shaped semantic file refuses; stderr: ${res.stderr}`);
+    assert.ok(/semantic/i.test(`${res.stdout}\n${res.stderr}`), 'harness-shaped refusal names the semantic reason');
+    assert.equal(fs.readFileSync(harnessPath, 'utf8'), before.content, 'harness-loaded preamble unchanged');
+    assert.equal(fs.statSync(harnessPath).mtimeMs, before.mtimeMs, 'harness-loaded mtime unchanged');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00155 AC2: consumer check without a router reference warns autoload-not-configured with remediation and unchanged exit/findings', () => {
+  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00155-check-warn-'));
+  try {
+    assert.equal(sdwConfig.cmdInit({ root: tmpDir }), 0, 'init succeeds');
+    const skillsFixture = path.resolve(__dirname, '../skills');
+    const captured = capture00155(() => sdwConfig.cmdCheck({ root: tmpDir, skillsRoot: skillsFixture }));
+    assert.equal(captured.code, 0, 'consumer check without a router reference keeps exit code 0 (warning only)');
+    assert.ok(captured.output.includes(AUTOLOAD_WARNING_00155),
+      `check warns exactly ${AUTOLOAD_WARNING_00155}; got:\n${captured.output}`);
+    assert.ok(captured.output.includes(AUTOLOAD_REMEDIATION_00155),
+      `warning carries the exact optional remediation "${AUTOLOAD_REMEDIATION_00155}"; got:\n${captured.output}`);
+    const jsonRaw = capture00155(() => sdwConfig.cmdCheck({ root: tmpDir, skillsRoot: skillsFixture, json: true }));
+    assert.equal(jsonRaw.code, 0, 'JSON check keeps exit code 0');
+    const parsed = JSON.parse(jsonRaw.output);
+    assert.equal(parsed.valid, true, 'warning does not flip validity');
+    assert.deepEqual(parsed.errors, [], 'warning adds no errors: exact empty fallback, not a vague non-failure');
+    const warnings = Array.isArray(parsed.warnings) ? parsed.warnings : [];
+    assert.ok(warnings.some((w) => String(w).includes(AUTOLOAD_WARNING_00155)),
+      `JSON warnings carry exactly ${AUTOLOAD_WARNING_00155}; got: ${JSON.stringify(warnings)}`);
+    assert.ok(warnings.some((w) => String(w).includes(AUTOLOAD_REMEDIATION_00155)),
+      `JSON warning carries the exact remediation; got: ${JSON.stringify(warnings)}`);
+    const names = parsed.checks.map((c) => c.name);
+    for (const expected of ['sdw_directory_exists', 'config_file_exists', 'config_schema_validation', 'skills_root_resolution']) {
+      assert.ok(names.includes(expected), `other finding ${expected} is unchanged and present`);
+    }
+    assert.ok(parsed.checks.filter((c) => c.passed).length === parsed.checks.length,
+      'all other findings still pass alongside the warning');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00155 AC2: failing consumer check keeps its non-zero exit with the warning added and errors unchanged', () => {
+  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00155-check-fail-'));
+  try {
+    assert.equal(sdwConfig.cmdInit({ root: tmpDir }), 0, 'init succeeds');
+    fs.writeFileSync(path.join(tmpDir, '.sdw', 'config.json'),
+      JSON.stringify({ specsDir: '{projectRoot}/.sdw/specs', scoreMin: 99 }, null, 2), 'utf8');
+    const skillsFixture = path.resolve(__dirname, '../skills');
+    const captured = capture00155(() => sdwConfig.cmdCheck({ root: tmpDir, skillsRoot: skillsFixture }));
+    assert.equal(captured.code, 1, 'invalid config keeps exit code exactly 1 after the warning is added');
+    assert.ok(captured.output.includes(AUTOLOAD_WARNING_00155), 'warning is present even when the check fails');
+    assert.ok(captured.output.includes(AUTOLOAD_REMEDIATION_00155), 'remediation is present even when the check fails');
+    assert.ok(/scoreMin/.test(captured.output), 'the pre-existing scoreMin error finding is unchanged');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00155 AC2: upstream check on this repo stays silent (semantic references detected)', () => {
+  const repoRoot = path.join(__dirname, '..');
+  const captured = capture00155(() => sdwConfig.cmdCheck({ root: repoRoot }));
+  assert.ok(!captured.output.includes(AUTOLOAD_WARNING_00155),
+    `upstream check prints no ${AUTOLOAD_WARNING_00155} warning because semantic references are detected`);
+});
+
+test('00155 AC3: canonical snippet lives in exactly one place under skills/sdw-config/', () => {
+  const storeDir = path.join(__dirname, '..', 'skills', 'sdw-config');
+  const hits = [];
+  const walk = (dir) => {
+    for (const name of fs.readdirSync(dir)) {
+      const full = path.join(dir, name);
+      if (fs.statSync(full).isDirectory()) { walk(full); continue; }
+      const content = fs.readFileSync(full, 'utf8');
+      if (content.includes('<!-- sdw-autoload:start -->')) hits.push(path.relative(storeDir, full));
+    }
+  };
+  walk(storeDir);
+  assert.deepEqual(hits, [path.join('templates', 'autoload-block.md')],
+    `exactly one canonical snippet store, not a copy plus a template; got: ${JSON.stringify(hits)}`);
+  const template = fs.readFileSync(path.join(storeDir, 'templates', 'autoload-block.md'), 'utf8');
+  assert.ok(template.includes('<!-- sdw-autoload:start -->'), 'store opens with the marker');
+  assert.ok(template.includes('<!-- sdw-autoload:end -->'), 'store closes with the marker');
+  assert.ok(template.includes('sdw-router/SKILL.md'), 'store renders the router skill path');
+});
+
+test('00155 AC3: consumer_agents_setup.md links to the canonical snippet and drops the second copy and routing summary', () => {
+  const guidePath = path.join(__dirname, '..', 'skills', 'sdw-router', 'references', 'consumer_agents_setup.md');
+  const text = fs.readFileSync(guidePath, 'utf8');
+  assert.ok(text.includes('autoload-block.md'),
+    'guide links to the single canonical snippet store by its exact filename');
+  assert.ok(!text.includes('<!-- sdw-autoload:start -->'),
+    'guide carries no second snippet copy (no marker block of its own)');
+  assert.ok(!text.includes('## Spec-Driven Workflow (SDW) Autoload'),
+    'guide carries no copy-paste autoload section duplicating the snippet');
+  assert.ok(!/- \*\*Routing Protocol:\*\*/.test(text) && !/Route specification authoring/.test(text),
+    'duplicated routing-protocol summary is removed or reduced to a router link');
+  assert.ok(/sdw-router\/SKILL\.md/.test(text), 'guide still routes readers to the router skill itself');
+});
+
+// ---------------------------------------------------------------------------
+// 00155-task-2-test (split 00145-b, Task 2): AC4 install-docs order/skip and
+// AC5 glossary + Tier 1 budget + zero runtime deps. TDD-red: the README
+// Quickstart, README section 5 sdw-config usage, docs/index.html install
+// section, and FEATURES.md sdw-config entry do not yet show the optional
+// autoload step, and GLOSSARY.md does not yet define the new terms, so the
+// order/skip and glossary assertions below must fail until the
+// implementation lands. The Tier 1 budget and zero-dependency guards pass
+// now and pin the constraint for the implementer.
+// Named consumer outside the spec's own files: a consumer reader following
+// the install docs top to bottom (init -> optional autoload -> check), and
+// the consumer harness loading the instruction file at session start.
+// ---------------------------------------------------------------------------
+
+function sliceBetween00155Task2(text, startRe, endRe) {
+  const start = text.search(startRe);
+  assert.ok(start !== -1, 'section start marker must exist');
+  const rest = text.slice(start);
+  if (!endRe) return rest;
+  const endRel = rest.slice(1).search(endRe);
+  return endRel === -1 ? rest : rest.slice(0, 1 + endRel);
+}
+
+function assertInstallOrder00155Task2(region, label) {
+  const initAt = region.search(/sdw-config init|sdw_config\.cjs init/);
+  const autoloadAt = region.search(/autoload-plan|autoload-apply|autoload/);
+  const checkAt = region.search(/sdw-doctor[\s\S]{0,160}?check|sdw_doctor\.cjs check/);
+  assert.ok(initAt !== -1, `${label} shows the init step`);
+  assert.ok(autoloadAt !== -1, `${label} shows the optional autoload step`);
+  assert.ok(checkAt !== -1, `${label} shows the sdw-doctor check step`);
+  assert.ok(initAt < autoloadAt,
+    `${label} lists the optional autoload step strictly after init`);
+  assert.ok(autoloadAt < checkAt,
+    `${label} lists the optional autoload step strictly before sdw-doctor check`);
+  assert.ok(/skip/i.test(region),
+    `${label} states that skipping the optional step is supported`);
+}
+
+test('00155 AC4: README Quickstart shows the optional autoload step after init and before sdw-doctor check with skip support', () => {
+  const repoRoot = path.join(__dirname, '..');
+  const readme = fs.readFileSync(path.join(repoRoot, 'README.md'), 'utf8');
+  const quickstart = sliceBetween00155Task2(readme, /^## Quickstart/m, /^## /m);
+  assertInstallOrder00155Task2(quickstart, 'README Quickstart');
+});
+
+test('00155 AC4: README section 5 sdw-config usage shows the optional autoload step after init and before sdw-doctor check with skip support', () => {
+  const repoRoot = path.join(__dirname, '..');
+  const readme = fs.readFileSync(path.join(repoRoot, 'README.md'), 'utf8');
+  const section = sliceBetween00155Task2(
+    readme, /### Using `sdw-config`/, /### Using `sdw-doctor`/
+  );
+  const doctorSection = sliceBetween00155Task2(readme, /### Using `sdw-doctor`/, /^## /m);
+  assertInstallOrder00155Task2(`${section}\n${doctorSection}`, 'README section 5 sdw-config usage');
+});
+
+test('00155 AC4: FEATURES.md sdw-config entry shows the optional autoload step after init and before sdw-doctor check with skip support', () => {
+  const repoRoot = path.join(__dirname, '..');
+  const features = fs.readFileSync(path.join(repoRoot, 'FEATURES.md'), 'utf8');
+  const entry = sliceBetween00155Task2(features, /^### 4\./m, /^### 5\./m);
+  assertInstallOrder00155Task2(entry, 'FEATURES.md sdw-config entry');
+});
+
+test('00155 AC4 sequence: every install surface carries the same ordered optional step (cross-surface consistency, repeated reads stable)', () => {
+  const repoRoot = path.join(__dirname, '..');
+  const readAll = () => ({
+    readme: fs.readFileSync(path.join(repoRoot, 'README.md'), 'utf8'),
+    features: fs.readFileSync(path.join(repoRoot, 'FEATURES.md'), 'utf8'),
+    site: fs.readFileSync(path.join(repoRoot, 'docs', 'index.html'), 'utf8')
+  });
+  const first = readAll();
+  const second = readAll();
+  assert.deepEqual(second, first, 'repeated reads are byte-stable (no timestamp ordering)');
+  const quickstart = sliceBetween00155Task2(first.readme, /^## Quickstart/m, /^## /m);
+  const entry = sliceBetween00155Task2(first.features, /^### 4\./m, /^### 5\./m);
+  const installStart = first.site.search(/id=["']install["']/);
+  assert.ok(installStart !== -1, 'website install section must exist');
+  const installSection = first.site.slice(installStart, first.site.search(/id=["']faq["']/));
+  for (const [surface, region] of [['README Quickstart', quickstart], ['FEATURES.md entry', entry], ['website install section', installSection]]) {
+    assertInstallOrder00155Task2(region, surface);
+  }
+});
+
+test('00155 AC5: GLOSSARY.md defines "harness instruction file" and "autoload block"', () => {
+  const repoRoot = path.join(__dirname, '..');
+  const glossary = fs.readFileSync(path.join(repoRoot, 'GLOSSARY.md'), 'utf8');
+  assert.ok(/harness instruction file/i.test(glossary),
+    'GLOSSARY.md defines "harness instruction file" exactly, not a vague instruction-file mention');
+  assert.ok(/autoload block/i.test(glossary),
+    'GLOSSARY.md defines "autoload block" exactly, not a vague autoload mention');
+});
+
+test('00155 AC5: sdw-config Tier 1 stays within its 120-line budget and references sdw-rules', () => {
+  const skillPath = path.join(__dirname, '..', 'skills', 'sdw-config', 'SKILL.md');
+  const text = fs.readFileSync(skillPath, 'utf8');
+  const lines = text.split('\n').length;
+  assert.ok(lines <= 120, `sdw-config SKILL.md Tier 1 stays within its 120-line budget, found ${lines} lines`);
+  assert.ok(text.includes('sdw-rules'), 'sdw-config Tier 1 references sdw-rules');
+});
+
+test('00155 AC5: zero runtime dependencies on Node 22 standard library only', () => {
+  const repoRoot = path.join(__dirname, '..');
+  const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf8'));
+  assert.deepEqual(pkg.dependencies || {}, {}, 'package.json carries no runtime dependencies: exact empty fallback');
+  const { builtinModules } = require('node:module');
+  const builtins = new Set(builtinModules.map((name) => name.replace(/^node:/, '')));
+  const script = fs.readFileSync(
+    path.join(repoRoot, 'skills', 'sdw-config', 'scripts', 'sdw_config.cjs'), 'utf8');
+  for (const match of script.matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)/g)) {
+    const required = match[1];
+    if (required.startsWith('.') || required.startsWith('/')) continue;
+    assert.ok(builtins.has(required.replace(/^node:/, '')),
+      `sdw_config.cjs uses Node standard library only; found non-stdlib require: ${required}`);
+  }
+});
+
+
 
 
diff --git a/tests/sdw_site.test.cjs b/tests/sdw_site.test.cjs
index 9152a13..7457dd0 100644
--- a/tests/sdw_site.test.cjs
+++ b/tests/sdw_site.test.cjs
@@ -1129,3 +1129,41 @@ test('00153 docs: skill references document the absent-scope resolution and the
   const configSpec = readRequired(path.join(repoRoot, 'skills/sdw-config/references/config_spec.md'), 'config_spec.md');
   assert.match(configSpec, /testScope/, 'config_spec.md must document the verification.testScope resolution');
 });
+
+// ---------------------------------------------------------------------------
+// 00155-task-2-test (split 00145-b, Task 2): AC4 website install surface and
+// AC6 island-regeneration gate. TDD-red: the website install section does
+// not yet show the optional autoload step, so the order/skip assertions
+// below must fail until the implementation lands. The island freshness guard
+// passes now and fails after any skill-description change until
+// `node scripts/build-site.cjs` regenerates the island (never hand-edited).
+// Named consumer: a consumer reader following the website install section
+// top to bottom (init -> optional autoload -> check).
+// ---------------------------------------------------------------------------
+
+test('00155 AC4: website install section shows the optional autoload step after init and before sdw-doctor check with skip support', () => {
+  const html = readRequired(indexPath, 'docs/index.html (00155 AC4 install section)');
+  const install = sliceRegion(html, /id=["']install["']/, [/id=["']faq["']/i], 'install section');
+  const initAt = install.search(/sdw_config\.cjs init|sdw-config init/);
+  const autoloadAt = install.search(/autoload-plan|autoload-apply|autoload/);
+  const checkAt = install.search(/sdw_doctor\.cjs check|sdw-doctor[\s\S]{0,160}?check/);
+  assert.ok(initAt !== -1, 'install section shows the init step');
+  assert.ok(autoloadAt !== -1, 'install section shows the optional autoload step');
+  assert.ok(checkAt !== -1, 'install section shows the sdw-doctor check step');
+  assert.ok(initAt < autoloadAt, 'install section lists the optional autoload step strictly after init');
+  assert.ok(autoloadAt < checkAt, 'install section lists the optional autoload step strictly before sdw-doctor check');
+  assert.match(install, /skip/i, 'install section states that skipping the optional step is supported');
+});
+
+test('00155 AC6: committed skills-data island embeds the current sdw-config text so a description change without regeneration fails', () => {
+  const islandMatch = readRequired(indexPath, 'docs/index.html (00155 AC6 island)')
+    .match(/<script[^>]*\bid=["']skills-data["'][^>]*>([\s\S]*?)<\/script>/i);
+  assert.ok(islandMatch, 'docs/index.html must contain the embedded skills-data island (regenerated, never hand-edited)');
+  const island = JSON.parse(islandMatch[1].trim());
+  const current = fs.readFileSync(path.join(skillsDir, 'sdw-config', 'SKILL.md'), 'utf8');
+  assert.equal(
+    island['sdw-config'],
+    current,
+    'island sdw-config entry must be the verbatim skills/sdw-config/SKILL.md text: regenerate with node scripts/build-site.cjs after any description change'
+  );
+});
diff --git a/tests/sdw_site_interactions.test.cjs b/tests/sdw_site_interactions.test.cjs
index 084ab20..d6c20ce 100644
--- a/tests/sdw_site_interactions.test.cjs
+++ b/tests/sdw_site_interactions.test.cjs
@@ -437,3 +437,30 @@ test('00153 site: generated index carries the affected-during-run claim', () =>
   assert.match(index, /affected/i, 'the generated site must describe the affected-during-run behavior');
   assert.ok(index.includes('--full-tests'), 'the generated site must document the --full-tests override');
 });
+
+// ---------------------------------------------------------------------------
+// 00155-task-2-test (split 00145-b, Task 2): AC6 regeneration mechanism.
+// Guard: the generator (not a hand edit) is what embeds skill text into the
+// island, proven by mutating the sdw-config description on a fixture tree
+// and observing the token in the regenerated island. Passes now; it pins
+// the `node scripts/build-site.cjs` (never hand-edit) + site-tests gate the
+// implementer must run when skill descriptions change.
+// ---------------------------------------------------------------------------
+
+test('00155 AC6: generator run on a tmp fixture embeds a mutated sdw-config description in the island (regen, not hand-edit)', (t) => {
+  const token = 'fixture-island-token-00155-autoload';
+  const fixtureRoot = makeFixtureRoot(t, {
+    mutate(root) {
+      const skillPath = path.join(root, 'skills', 'sdw-config', 'SKILL.md');
+      const original = fs.readFileSync(skillPath, 'utf8');
+      const marked = `${original}\n${token}\n`;
+      assert.ok(marked !== original, 'fixture must mark the sdw-config body with a unique token');
+      fs.writeFileSync(skillPath, marked, 'utf8');
+    }
+  });
+  const proc = runGenerator(fixtureRoot);
+  assert.equal(proc.status, 0, `generator must exit 0 on a valid fixture tree, got ${proc.status}: ${proc.stdout}${proc.stderr}`);
+  const generated = fs.readFileSync(path.join(fixtureRoot, 'docs', 'index.html'), 'utf8');
+  const island = parseSkillsData(generated, 'fixture docs/index.html');
+  assert.ok(island['sdw-config'].includes(token), 'fixture island must embed the mutated sdw-config token, proving build-time regeneration');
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
