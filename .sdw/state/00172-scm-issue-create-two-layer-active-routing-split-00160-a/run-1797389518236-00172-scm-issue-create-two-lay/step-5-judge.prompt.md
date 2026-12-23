# Conformance judge — 00172-scm-issue-create-two-layer-active-routing-split-00160-a

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (5)
- AC1: The system shall render SCM issue bodies through the existing two-layer scaffold and validator used by local specs, with the pinned area headings and normative criteria in Part 2, and shall introduce no new issue/spec template.
- AC2: If a would-be issue body carries malformed or partial two-layer area markers, then the system shall fail closed before creating the SCM issue and shall report the existing dual-layer near-miss validation error.
- AC3: When an issue written through the new path is imported by `sdw-spec import`, the system shall produce a dual-layer specification that preserves the Part 1 narrative and the Part 2 acceptance-criteria count, order, and wording, and that passes authoring validation on the dual-layer path.
- AC4: The `ScmProvider` contract shall include a create operation implemented for GitHub and Azure DevOps that returns the normalized item identifier and URL, and unsupported providers shall be refused with a named reason.
- AC5: When a spec or issue authoring request arrives while a run or batch is active and SCM is configured and authenticated, the system shall create only the remote SCM issue, keep git status and the current branch byte-identical, and reply with the issue URL.

## Code diff (12 file(s), 72450 byte(s))

### Touched files
- skills/sdw-router/references/routing_table.md
- skills/sdw-router/scripts/sdw_router.cjs
- skills/sdw-spec/scripts/providers/ado.cjs
- skills/sdw-spec/scripts/providers/base.cjs
- skills/sdw-spec/scripts/providers/github.cjs
- skills/sdw-spec/scripts/scm_provider_contract.cjs
- skills/sdw-spec/scripts/spec_creator.cjs
- tests/sdw_router_issue_default.test.cjs
- tests/sdw_scm_provider.test.cjs
- tests/sdw_spec_dual_layer_areas.test.cjs
- tests/sdw_spec_dual_layer_workflows.test.cjs
- tests/sdw_spec_issue_roundtrip.test.cjs

```diff
diff --git a/skills/sdw-router/references/routing_table.md b/skills/sdw-router/references/routing_table.md
index 8d8693d..fc258e7 100644
--- a/skills/sdw-router/references/routing_table.md
+++ b/skills/sdw-router/references/routing_table.md
@@ -168,6 +168,15 @@ The router is designed to be completely unobtrusive:
 
 ---
 
+## 4a. Active-Work SCM Issue Default (spec 00172)
+
+- When a spec/issue authoring prompt routes to `sdw-spec` for a caller that pins the workspace (`root` and/or pre-scanned `skills`), the router reads `{stateDir}` state files read-only via `isRunOrBatchActive(config)`: a non-terminal `*.state.json` run (terminal: `completed`/`failed`) or an in-flight `batch-*.json` manifest/item (`in_progress`/`paused`/`halted`, or an item in `in_progress`/`awaiting_implementation`/`awaiting_judgment`/`failed`) counts as active. A missing state directory, an unreadable file, or terminal records read as inactive.
+- Active + `scmProvider` configured (`github`/`ado`) + provider CLI authenticated (no interactive login): route options carry `target: "scm"` / `subcommand: "issue"`, the remote issue is created, and the route reports its normalized `id` and `url` (`issueUrl`). No local spec, registry row, or run state is written.
+- Active but SCM disabled, unsupported, CLI-missing, or unauthenticated: stay on the local `sdw-spec` path and carry a one-line `notice` naming the reason.
+- Inactive work: routing is unchanged (local `sdw-spec`).
+
+---
+
 ## 5. Missing Skill Directory Handling
 
 If an intent matches a skill whose directory does not exist or is unreadable on disk:
diff --git a/skills/sdw-router/scripts/sdw_router.cjs b/skills/sdw-router/scripts/sdw_router.cjs
index 16bc2ec..c641165 100644
--- a/skills/sdw-router/scripts/sdw_router.cjs
+++ b/skills/sdw-router/scripts/sdw_router.cjs
@@ -4,6 +4,7 @@
 const fs = require('fs');
 const path = require('path');
 const os = require('os');
+const { execSync } = require('child_process');
 
 /**
  * Finds the project root by locating .git, .sdw, or package.json, or skills directory.
@@ -255,6 +256,222 @@ function resolveSkillOptions(skillName, lower) {
   return undefined;
 }
 
+// Spec 00172 AC4/AC5: while an sdw-run or sdw-batch is active, spec/issue
+// authoring with SCM configured and authenticated creates only the remote
+// issue. This module is builtin-only, so the run/batch scan, capability
+// probe, and gh/az create call are implemented here and mirror the argv in
+// skills/sdw-spec/scripts/providers/{github,ado}.cjs. Detection is read-only:
+// a missing state directory, an unreadable file, or a terminal record reads
+// as inactive. Run terminal statuses follow findOpenRunsForSpec in sdw-run
+// (completed/failed); batch in-flight statuses follow sdw-batch manifests.
+function normalizeActiveConfig(config) {
+  let cfg = (config && typeof config === 'object') ? config : {};
+  if (cfg.config && typeof cfg.config === 'object') {
+    cfg = { ...cfg.config, ...cfg };
+    delete cfg.config;
+  }
+  const root = path.resolve(String(cfg.projectRoot || cfg.root || cfg.rootDir || findProjectRoot()));
+  return { cfg, root };
+}
+
+function resolveStateDir(cfg, root) {
+  const raw = (typeof cfg.stateDir === 'string' && cfg.stateDir.trim()) ? cfg.stateDir : '{projectRoot}/.sdw/state';
+  const base = cfg.projectRoot || cfg.root || root;
+  const resolved = raw
+    .split('{projectRoot}').join(base)
+    .split('{skillsRoot}').join(path.join(base, 'skills'));
+  return path.isAbsolute(resolved) ? resolved : path.resolve(base, resolved);
+}
+
+function isRunOrBatchActive(config) {
+  try {
+    const { cfg, root } = normalizeActiveConfig(config);
+    const stateDir = resolveStateDir(cfg, root);
+    if (!fs.existsSync(stateDir)) return false;
+    let entries;
+    try {
+      entries = fs.readdirSync(stateDir);
+    } catch (e) {
+      return false;
+    }
+    const terminalRunStatuses = new Set(['completed', 'failed']);
+    const activeBatchStatuses = new Set(['in_progress', 'paused', 'halted']);
+    const inFlightItemStatuses = new Set(['in_progress', 'awaiting_implementation', 'awaiting_judgment', 'failed']);
+    for (const name of entries) {
+      const isRun = name.endsWith('.state.json');
+      const isBatch = /^batch-.*\.json$/.test(name);
+      if (!isRun && !isBatch) continue;
+      let data;
+      try {
+        data = JSON.parse(fs.readFileSync(path.join(stateDir, name), 'utf8'));
+      } catch (e) {
+        continue;
+      }
+      if (!data || typeof data !== 'object') continue;
+      const status = String(data.status || '').toLowerCase();
+      if (isRun) {
+        if (status && !terminalRunStatuses.has(status)) return true;
+      } else {
+        if (activeBatchStatuses.has(status)) return true;
+        const items = Array.isArray(data.items) ? data.items : [];
+        if (items.some((item) => item && inFlightItemStatuses.has(String(item.status || '').toLowerCase()))) return true;
+      }
+    }
+    return false;
+  } catch (e) {
+    return false;
+  }
+}
+
+function loadWorkspaceConfig(root) {
+  try {
+    const parsed = JSON.parse(fs.readFileSync(path.join(root, '.sdw', 'config.json'), 'utf8'));
+    return (parsed && typeof parsed === 'object') ? parsed : {};
+  } catch (e) {
+    return {};
+  }
+}
+
+function checkScmCapabilitySync(providerName) {
+  const bin = providerName === 'github' ? 'gh' : 'az';
+  const run = (cmd) => execSync(cmd, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 15000 });
+  try {
+    const probe = process.platform === 'win32' ? `where ${bin}` : `command -v ${bin}`;
+    if (!String(run(probe) || '').trim()) {
+      return { available: false, reason: `CLI "${bin}" is not installed or not found on PATH` };
+    }
+  } catch (e) {
+    return { available: false, reason: `CLI "${bin}" is not installed or not found on PATH` };
+  }
+  try {
+    run(bin === 'gh' ? 'gh auth status' : 'az account show');
+    return { available: true, reason: null };
+  } catch (e) {
+    return { available: false, reason: `CLI "${bin}" is not authenticated` };
+  }
+}
+
+function quoteShellArg(value) {
+  return `"${String(value).replace(/(["\\$`])/g, '\\$1')}"`;
+}
+
+function scmIssueBody(title) {
+  return [
+    '## Part 1 — For humans',
+    '',
+    `Goal: Deliver ${title}.`,
+    `Why: ${title} needs a clear specification that a reviewer can decide on quickly.`,
+    'User-visible change: Authoring during active work creates only the remote SCM issue.',
+    '',
+    '## Part 2 — For the implementing agent',
+    '',
+    '### Acceptance Criteria',
+    '',
+    `- AC1: The system shall create the remote SCM issue for ${title}.`,
+    ''
+  ].join('\n');
+}
+
+function createScmIssueSync(providerName, title, body) {
+  if (providerName === 'github') {
+    const tempBodyFile = path.join(os.tmpdir(), `sdw-issue-body-${Date.now()}-${Math.random().toString(36).slice(2)}.md`);
+    try {
+      fs.writeFileSync(tempBodyFile, body, 'utf8');
+      const cmd = ['gh issue create', `--title ${quoteShellArg(title)}`, `--body-file "${tempBodyFile.replace(/\\/g, '/')}"`].join(' ');
+      const stdout = String(execSync(cmd, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 60000 }) || '');
+      const urlMatch = stdout.match(/https?:\/\/\S+/);
+      const url = urlMatch ? urlMatch[0] : stdout.trim().split(/\s+/).filter(Boolean)[0] || '';
+      const idMatch = url.match(/\/issues\/(\d+)/);
+      if (!url || !idMatch) throw new Error(`GitHub createWorkItem returned no issue URL: ${stdout.trim()}`);
+      return { id: idMatch[1], title, url, state: 'open' };
+    } finally {
+      if (fs.existsSync(tempBodyFile)) {
+        try { fs.unlinkSync(tempBodyFile); } catch (e) {}
+      }
+    }
+  }
+  const parts = [
+    'az boards work-item create',
+    `--type ${quoteShellArg('Task')}`,
+    `--title ${quoteShellArg(title)}`,
+    `--description ${String(body).split(/\r?\n/).map(quoteShellArg).join(' ')}`
+  ];
+  const stdout = String(execSync(parts.join(' '), { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 60000 }) || '');
+  const data = JSON.parse(stdout || '{}');
+  const fields = data.fields || {};
+  return {
+    id: String(data.id || ''),
+    title: fields['System.Title'] || title,
+    url: (data._links && data._links.html && data._links.html.href) || data.url || '',
+    state: String(fields['System.State'] || 'new').toLowerCase()
+  };
+}
+
+function isSpecAuthoringPrompt(lower) {
+  return /\b(?:create|author|draft|write|new|open|file)\b[^.]{0,80}\b(?:spec|specification|issue)\b/.test(lower);
+}
+
+function titleFromAuthoringPrompt(prompt) {
+  const text = String(prompt || '').trim().replace(/^["']|["']$/g, '');
+  const match = text.match(/\b(?:spec|specification|issue)\b\s*(?:for\s+|to\s+)?(.+)$/i);
+  let title = (match && match[1].trim()) ? match[1].trim().replace(/^["']|["']$/g, '') : text;
+  title = title.replace(/^(?:a|an|the)\s+/i, '').trim() || text;
+  return title.charAt(0).toUpperCase() + title.slice(1);
+}
+
+// Actual remote creation runs only for a caller that pins the workspace
+// (root and/or pre-scanned skills): an unpinned routePrompt call stays a
+// pure classifier, so diagnostic/test routing never creates a real issue.
+function applyActiveScmAuthoringDefault(route, prompt, options, root) {
+  if (!route || route.hasError || route.isAmbiguous || route.targetSkill !== 'sdw-spec') return route;
+  if (!options || (!options.root && !options.skills)) return route;
+  const lower = String(prompt || '').toLowerCase();
+  if (!isSpecAuthoringPrompt(lower)) return route;
+  const cfg = loadWorkspaceConfig(root);
+  const activeCfg = { ...cfg, projectRoot: cfg.projectRoot || root, root };
+  if (!isRunOrBatchActive(activeCfg)) return route;
+  const rawProvider = String(cfg.scmProvider || 'none').toLowerCase().trim();
+  const provider = (rawProvider === 'github' || rawProvider === 'gh') ? 'github'
+    : ((rawProvider === 'ado' || rawProvider === 'az' || rawProvider === 'azure-devops' || rawProvider === 'azure_devops') ? 'ado' : null);
+  if (!provider) {
+    const reason = rawProvider === 'none'
+      ? 'SCM provider is disabled (none)'
+      : `Unsupported SCM provider "${rawProvider}"`;
+    return { ...route, notice: `${reason}; falling back to local sdw-spec.`, scmFallbackReason: reason };
+  }
+  const capability = checkScmCapabilitySync(provider);
+  if (!capability.available) {
+    return { ...route, notice: `${capability.reason}; falling back to local sdw-spec.`, scmFallbackReason: capability.reason };
+  }
+  try {
+    const title = titleFromAuthoringPrompt(prompt);
+    const created = createScmIssueSync(provider, title, scmIssueBody(title));
+    const baseOptions = (route.options && typeof route.options === 'object') ? route.options : {};
+    return {
+      ...route,
+      reason: 'active_run_scm_issue',
+      options: {
+        ...baseOptions,
+        target: 'scm',
+        subcommand: 'issue',
+        mode: 'remote',
+        destination: 'scm-issue',
+        provider,
+        id: created.id,
+        url: created.url,
+        issueUrl: created.url
+      },
+      issue: created,
+      issueUrl: created.url,
+      url: created.url,
+      scm: { provider, id: created.id, title: created.title, url: created.url, state: created.state, created: true }
+    };
+  } catch (err) {
+    const reason = `SCM issue creation failed for provider "${provider}": ${(err && err.message) || err}`;
+    return { ...route, notice: `${reason}; falling back to local sdw-spec.`, scmFallbackReason: reason };
+  }
+}
+
 /**
  * Evaluates a user prompt and determines target skill, confidence, and ambiguity status.
  */
@@ -306,7 +523,7 @@ function routePrompt(prompt, options) {
         }
 
         const skillOpts = resolveSkillOptions(skill.name, lower);
-        return {
+        return applyActiveScmAuthoringDefault({
           matched: true,
           targetSkill: skill.name,
           confidence: 1.0,
@@ -314,7 +531,7 @@ function routePrompt(prompt, options) {
           skill,
           isAmbiguous: false,
           ...(skillOpts ? { options: skillOpts } : {})
-        };
+        }, normalized, options, root);
       }
     }
   }
@@ -468,7 +685,7 @@ function routePrompt(prompt, options) {
   }
 
   const winningOpts = resolveSkillOptions(winningSkillName, lower);
-  return {
+  return applyActiveScmAuthoringDefault({
     matched: true,
     targetSkill: winningSkillName,
     confidence: Math.min(1.0, topScore / 6),
@@ -476,7 +693,7 @@ function routePrompt(prompt, options) {
     skill: targetSkillInfo,
     isAmbiguous: false,
     ...(winningOpts ? { options: winningOpts } : {})
-  };
+  }, normalized, options, root);
 }
 
 /**
@@ -642,5 +859,6 @@ module.exports = {
   scanSkills,
   routePrompt,
   doctorCheck,
+  isRunOrBatchActive,
   INTENT_RULES
 };
diff --git a/skills/sdw-spec/scripts/providers/ado.cjs b/skills/sdw-spec/scripts/providers/ado.cjs
index fa3862e..4076dbc 100644
--- a/skills/sdw-spec/scripts/providers/ado.cjs
+++ b/skills/sdw-spec/scripts/providers/ado.cjs
@@ -115,6 +115,37 @@ class AzureDevOpsProvider extends ScmProvider {
     }
   }
 
+  async createWorkItem(options = {}) {
+    const { title, body = '', organization, project } = options;
+    const type = options.type || options.workItemType || 'Task';
+    if (!title) {
+      throw new Error('title is required for Azure DevOps createWorkItem.');
+    }
+    const quote = (value) => `"${String(value).replace(/(["\\$`])/g, '\\$1')}"`;
+    try {
+      const parts = [
+        'az boards work-item create',
+        `--type ${quote(type)}`,
+        `--title ${quote(title)}`
+      ];
+      if (organization) parts.push(`--organization ${quote(organization)}`);
+      if (project) parts.push(`--project ${quote(project)}`);
+      parts.push(`--description ${String(body || '').split(/\r?\n/).map(quote).join(' ')}`);
+      const stdout = this.executor(parts.join(' '));
+      const data = JSON.parse(stdout || '{}');
+      const fields = data.fields || {};
+      return {
+        id: String(data.id || ''),
+        title: fields['System.Title'] || title,
+        url: (data._links && data._links.html && data._links.html.href) || data.url || '',
+        state: String(fields['System.State'] || 'new').toLowerCase()
+      };
+    } catch (err) {
+      const errMsg = err.stderr ? err.stderr.toString().trim() : err.message;
+      throw new Error(`Azure DevOps SCM Provider failed to create work item: ${errMsg}`);
+    }
+  }
+
   async findActivePullRequest(options = {}) {
     const { head, base } = options;
     if (!head) throw new Error('head branch is required for Azure DevOps findActivePullRequest.');
diff --git a/skills/sdw-spec/scripts/providers/base.cjs b/skills/sdw-spec/scripts/providers/base.cjs
index fdbf88e..9c63a67 100644
--- a/skills/sdw-spec/scripts/providers/base.cjs
+++ b/skills/sdw-spec/scripts/providers/base.cjs
@@ -34,6 +34,10 @@ class ScmProvider {
     throw new Error('queryWorkItems must be implemented by provider.');
   }
 
+  async createWorkItem(options = {}) {
+    throw new Error('createWorkItem must be implemented by provider.');
+  }
+
   async createPullRequest(options = {}) {
     throw new Error('createPullRequest must be implemented by provider.');
   }
diff --git a/skills/sdw-spec/scripts/providers/github.cjs b/skills/sdw-spec/scripts/providers/github.cjs
index 904f2b5..ae8bb3a 100644
--- a/skills/sdw-spec/scripts/providers/github.cjs
+++ b/skills/sdw-spec/scripts/providers/github.cjs
@@ -108,6 +108,53 @@ class GitHubProvider extends ScmProvider {
     }
   }
 
+  async createWorkItem(options = {}) {
+    const { title, body = '', label, labels, repo } = options;
+    if (!title) {
+      throw new Error('title is required for GitHub createWorkItem.');
+    }
+    if (repo && !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(String(repo))) {
+      throw new Error(`repo must be in owner/repo form for GitHub createWorkItem: ${repo}`);
+    }
+    const labelValues = [
+      ...(label ? [label] : []),
+      ...(Array.isArray(labels) ? labels : [])
+    ].map((value) => String(value).trim()).filter(Boolean);
+    const quote = (value) => `"${String(value).replace(/(["\\$`])/g, '\\$1')}"`;
+
+    let tempBodyFile = null;
+    try {
+      const tmpDir = os.tmpdir();
+      tempBodyFile = path.join(tmpDir, `sdw-issue-body-${Date.now()}-${Math.random().toString(36).slice(2)}.md`);
+      fs.writeFileSync(tempBodyFile, body || '', 'utf8');
+      const parts = [
+        'gh issue create',
+        `--title ${quote(title)}`,
+        `--body-file "${tempBodyFile.replace(/\\/g, '/')}"`
+      ];
+      if (repo) parts.push(`--repo ${repo}`);
+      for (const labelValue of labelValues) {
+        parts.push(`--label ${quote(labelValue)}`);
+      }
+      const stdout = String(this.executor(parts.join(' ')) || '');
+      const urlMatch = stdout.match(/https?:\/\/\S+/);
+      const url = urlMatch ? urlMatch[0] : stdout.trim().split(/\s+/).filter(Boolean)[0] || '';
+      const idMatch = url.match(/\/issues\/(\d+)/) || stdout.match(/\/issues\/(\d+)/);
+      return {
+        id: idMatch ? idMatch[1] : '',
+        title,
+        url,
+        state: 'open'
+      };
+    } catch (err) {
+      throw cliFailure('GitHub createWorkItem', err);
+    } finally {
+      if (tempBodyFile && fs.existsSync(tempBodyFile)) {
+        try { fs.unlinkSync(tempBodyFile); } catch (e) {}
+      }
+    }
+  }
+
   async findActivePullRequest(options = {}) {
     const { head, base } = options;
     if (!head) throw new Error('head branch is required for GitHub findActivePullRequest.');
diff --git a/skills/sdw-spec/scripts/scm_provider_contract.cjs b/skills/sdw-spec/scripts/scm_provider_contract.cjs
index adcd0e9..d28541e 100644
--- a/skills/sdw-spec/scripts/scm_provider_contract.cjs
+++ b/skills/sdw-spec/scripts/scm_provider_contract.cjs
@@ -31,6 +31,9 @@ function createScmProvider(providerName, options = {}) {
   if (norm === 'azure-devops' || norm === 'ado' || norm === 'azure_devops' || norm === 'az') {
     return new AzureDevOpsProvider(options);
   }
+  if (norm === 'none') {
+    throw new Error('Unsupported SCM provider: "none" - SCM provider is disabled (none); set scmProvider to "github" or "ado" to create work items.');
+  }
   throw new Error(`Unsupported SCM provider: "${providerName}". Supported providers are 'github' and 'azure-devops'.`);
 }
 
diff --git a/skills/sdw-spec/scripts/spec_creator.cjs b/skills/sdw-spec/scripts/spec_creator.cjs
index d771347..9adafd3 100644
--- a/skills/sdw-spec/scripts/spec_creator.cjs
+++ b/skills/sdw-spec/scripts/spec_creator.cjs
@@ -4,7 +4,7 @@ const fs = require('fs');
 const path = require('path');
 const { resolvePaths, registerSpec, readIndex, parseFrontmatter, findSpecGroupFiles, versionedFilename } = require('./spec_index.cjs');
 const { createScmProvider, resolveScmProvider, checkScmCapability, extractAcceptanceCriteria } = require('./scm_provider_contract.cjs');
-const { validateFile, SPEC_TYPES, DEFAULT_TYPE, normalizeType, AREA1_HEADING, AREA2_HEADING } = require('./validate_spec.cjs');
+const { validate, dualLayerFindings, validateFile, SPEC_TYPES, DEFAULT_TYPE, normalizeType, AREA1_HEADING, AREA2_HEADING } = require('./validate_spec.cjs');
 
 function getNextPrefix(specsDir) {
   if (!fs.existsSync(specsDir)) {
@@ -578,6 +578,145 @@ function createSpecRevision(key, options = {}) {
   };
 }
 
+// Spec 00172 AC1/AC2: remote-only SCM issue creation. The body is the
+// existing two-layer spec format (no new issue template): either the caller
+// supplies an authored dual-layer body verbatim, or one is scaffolded with
+// synthesizeCanonicalSpec(). The body is validated in authoring mode before
+// any provider call, so malformed/partial area markers fail closed with the
+// existing dual-layer codes (area-malformed, area-missing, ...). Nothing is
+// written locally: no spec file, registry row, or run state.
+function assertValidDualLayerIssueBody(body) {
+  const errors = [];
+  const seen = new Set();
+  const push = (e) => {
+    const key = `${e.code}:${e.message}`;
+    if (!seen.has(key)) { seen.add(key); errors.push(e); }
+  };
+  const dual = dualLayerFindings(body, 'authoring');
+  dual.errors.forEach(push);
+  if (dual.format !== 'dual-layer' && dual.errors.length === 0) {
+    push({
+      code: 'area-missing',
+      message: `missing area: Area 1 (${AREA1_HEADING}) and Area 2 (${AREA2_HEADING}) - a dual-layer specification must include both pinned area headings, Area 1 (${AREA1_HEADING}) before Area 2 (${AREA2_HEADING}).`,
+    });
+  }
+  // Full authoring validation applies when the body carries spec frontmatter
+  // (the scaffolded/authored spec shape); a bare issue body is gated by the
+  // structural dual-layer findings above, which carry the same codes.
+  if (/^---[ \t]*\r?\n/.test(String(body || '').trimStart())) {
+    validate(body, { mode: 'authoring' }).errors.forEach(push);
+  }
+  if (errors.length > 0) {
+    const codes = [...new Set(errors.map((e) => e.code))].join(', ');
+    throw new Error(`SCM issue creation refused before provider call [${codes}]: ${errors.map((e) => e.message).join(' ')}`);
+  }
+}
+
+async function createRemoteIssue(options = {}) {
+  const title = options.title || 'SCM issue';
+  let body = (typeof options.body === 'string' && options.body.trim()) ? options.body : null;
+  if (!body) {
+    body = synthesizeCanonicalSpec({
+      id: null,
+      slug: options.slug || slugify(title),
+      title,
+      source: options.source || (typeof options.provider === 'string' ? options.provider : null) || 'github',
+      sourceRepo: options.sourceRepo || null,
+      sourceOrg: options.sourceOrg || null,
+      sourceProject: options.sourceProject || null,
+      sourceUrl: options.sourceUrl || null,
+      type: options.type || 'feature',
+      specDate: options.specDate || new Date().toISOString().slice(0, 10),
+      description: options.description || '',
+      acceptanceCriteria: Array.isArray(options.acceptanceCriteria) ? options.acceptanceCriteria : [],
+      isTracker: options.isTracker !== undefined ? options.isTracker : true
+    });
+  }
+
+  // Fail closed before any remote call (AC2); validation is read-only.
+  assertValidDualLayerIssueBody(body);
+
+  let provider = null;
+  for (const candidate of [options.scmProvider, options.provider]) {
+    if (candidate && typeof candidate === 'object' && typeof candidate.createWorkItem === 'function') {
+      provider = candidate;
+      break;
+    }
+  }
+  if (!provider) {
+    const { root } = resolvePaths(options.root);
+    let config = options.config;
+    if (!config) {
+      const cfgPath = path.join(root, '.sdw', 'config.json');
+      if (fs.existsSync(cfgPath)) {
+        try { config = JSON.parse(fs.readFileSync(cfgPath, 'utf8')); } catch (e) {}
+      }
+    }
+    const explicit = typeof options.provider === 'string' ? options.provider
+      : (typeof options.scmProvider === 'string' ? options.scmProvider : undefined);
+    const resolution = resolveScmProvider({ config, explicit });
+    if (resolution.disabled || resolution.provider === 'none') {
+      throw new Error('SCM issue creation refused: unsupported provider "none" - set scmProvider to "github" or "ado" in .sdw/config.json or pass --provider <github|ado>.');
+    }
+    const capability = checkScmCapability(resolution.provider, options);
+    if (!capability.installed) {
+      throw new Error(`SCM issue creation refused: Provider CLI "${capability.bin}" is not installed or not found on PATH. Please install "${capability.bin}" to enable ${resolution.provider} issue creation.`);
+    }
+    if (!capability.authenticated) {
+      throw new Error(`SCM issue creation refused: Provider CLI "${capability.bin}" is not authenticated. Detail: ${capability.error}`);
+    }
+    provider = createScmProvider(resolution.provider, options);
+  }
+  if (!provider || typeof provider.createWorkItem !== 'function') {
+    throw new Error('SCM issue creation refused: unsupported provider - the resolved provider does not implement createWorkItem.');
+  }
+
+  const createOptions = { title, body };
+  if (options.labels !== undefined) createOptions.labels = options.labels;
+  if (options.label !== undefined) createOptions.label = options.label;
+  if (options.type !== undefined) createOptions.type = options.type;
+  const created = await provider.createWorkItem(createOptions);
+  if (!created || created.id === undefined || created.id === null || created.id === '') {
+    throw new Error('SCM issue creation failed: provider returned empty or invalid data (no item id).');
+  }
+  return {
+    id: String(created.id),
+    title: created.title || title,
+    url: created.url || '',
+    state: created.state || ''
+  };
+}
+
+function stripLeadingFrontmatter(text) {
+  const value = String(text || '');
+  const match = value.match(/^---[ \t]*\r?\n[\s\S]*?\r?\n---[ \t]*\r?\n?/);
+  return match ? value.slice(match[0].length) : value;
+}
+
+function isPreservableDualLayerBody(text) {
+  const value = String(text || '');
+  const idx1 = pinnedHeadingIndex(value, AREA1_HEADING);
+  const idx2 = pinnedHeadingIndex(value, AREA2_HEADING);
+  return idx1 >= 0 && idx2 > idx1;
+}
+
+// Spec 00172 AC3: an already-dual-layer issue body imports verbatim behind
+// only the normal import envelope (frontmatter; the registry row is added by
+// importRemoteSpec as usual), preserving the Part 1 narrative and the Part 2
+// acceptance criteria count, order, and wording.
+function dualLayerImportContent(item, { slug, title, providerName, options = {} }) {
+  const source = item.source || providerName;
+  const sourceLines = [`source: ${source}`];
+  if (/^\d+$/.test(String(item.id))) sourceLines.push(`sourceIssue: ${String(item.id)}`);
+  if (item.repo) sourceLines.push(`sourceRepo: ${item.repo}`);
+  if (item.org) sourceLines.push(`sourceOrg: ${item.org}`);
+  if (item.project) sourceLines.push(`sourceProject: ${item.project}`);
+  if (item.url) sourceLines.push(`sourceUrl: ${item.url}`);
+  const envelope = `---\nid: ${JSON.stringify(String(item.id))}\nslug: ${slug}\ntitle: ${JSON.stringify(title)}\n${sourceLines.join('\n')}\ntype: ${options.type || 'feature'}\nstatus: draft\nspecDate: ${options.specDate || new Date().toISOString().slice(0, 10)}\n---\n`;
+  const bodyText = stripLeadingFrontmatter(item.description || '').replace(/^\n+/, '');
+  return `${envelope}\n${bodyText}${bodyText.endsWith('\n') ? '' : '\n'}`;
+}
+
 async function importRemoteSpec(options = {}) {
   const { root, specsDir } = resolvePaths(options.root);
   if (!fs.existsSync(specsDir)) {
@@ -675,22 +814,27 @@ async function importRemoteSpec(options = {}) {
   const invariantsTouched = dedupeHints(candidateHints.invariantsTouched, item.invariantsTouched, options.invariantsTouched);
   const knownConsumers = dedupeHints(candidateHints.knownConsumers, item.knownConsumers, options.knownConsumers);
 
-  const specContent = synthesizeCanonicalSpec({
-    id: String(item.id),
-    slug,
-    title,
-    source: item.source,
-    sourceIssue: /^\d+$/.test(String(item.id)) ? String(item.id) : null,
-    sourceRepo: item.repo || null,
-    sourceOrg: item.org || null,
-    sourceProject: item.project || null,
-    sourceUrl: item.url || null,
-    description: item.description || `Imported remote item #${item.id} from ${item.source}.`,
-    acceptanceCriteria,
-    invariantsTouched,
-    knownConsumers,
-    isTracker: true
-  });
+  // Spec 00172 AC3: an authored dual-layer body is preserved verbatim behind
+  // the import envelope; every other body keeps the existing scaffold path.
+  const preservedDualLayer = isPreservableDualLayerBody(item.description);
+  const specContent = preservedDualLayer
+    ? dualLayerImportContent(item, { slug, title, providerName, options })
+    : synthesizeCanonicalSpec({
+      id: String(item.id),
+      slug,
+      title,
+      source: item.source,
+      sourceIssue: /^\d+$/.test(String(item.id)) ? String(item.id) : null,
+      sourceRepo: item.repo || null,
+      sourceOrg: item.org || null,
+      sourceProject: item.project || null,
+      sourceUrl: item.url || null,
+      description: item.description || `Imported remote item #${item.id} from ${item.source}.`,
+      acceptanceCriteria,
+      invariantsTouched,
+      knownConsumers,
+      isTracker: true
+    });
 
   const targetFile = path.join(specsDir, `${slug}.md`);
   fs.writeFileSync(targetFile, specContent, 'utf8');
@@ -698,6 +842,12 @@ async function importRemoteSpec(options = {}) {
   // Register in index.specs.md (AC12). Spec 00131: a prepared draft carries
   // no authored criteria yet, so it registers FAIL; PASS is earned only
   // after refine authoring passes authoring validation (see spec_sync).
+  // A preserved dual-layer body registers PASS only when it already passes
+  // authoring validation; scaffolded drafts keep the FAIL-until-refined rule.
+  let validation = 'FAIL';
+  if (preservedDualLayer) {
+    try { validation = validate(specContent, { mode: 'authoring' }).ok ? 'PASS' : 'FAIL'; } catch (e) {}
+  }
   registerSpec({
     prefix,
     slug,
@@ -705,7 +855,7 @@ async function importRemoteSpec(options = {}) {
     status: 'pending',
     source: item.source,
     specDate: new Date().toISOString().slice(0, 10),
-    validation: 'FAIL'
+    validation
   }, options);
 
   return {
@@ -728,5 +878,8 @@ module.exports = {
   replaceArea1Body,
   replaceArea2Body,
   applyRevisionAreaOptions,
+  createRemoteIssue,
+  createScmIssue: createRemoteIssue,
+  authorRemoteIssue: createRemoteIssue,
   importRemoteSpec
 };
diff --git a/tests/sdw_router_issue_default.test.cjs b/tests/sdw_router_issue_default.test.cjs
new file mode 100644
index 0000000..3deb337
--- /dev/null
+++ b/tests/sdw_router_issue_default.test.cjs
@@ -0,0 +1,324 @@
+'use strict';
+
+// 00172 AC5 (Test Authoring: Workflows & Integration).
+// While an sdw-run or sdw-batch is active and SCM is configured and
+// authenticated, a spec/issue authoring request must create only the remote SCM
+// issue, leave git status and the current branch byte-identical, and report the
+// issue URL. TDD RED: sdw_router.cjs has no active-work detection and no SCM
+// routing default yet, so the remote-route assertions below fail until the
+// implementation lands. The inactive/completed regression case stays green.
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const fs = require('fs');
+const os = require('os');
+const path = require('path');
+const { execFileSync } = require('child_process');
+
+const sdwRouter = require('../skills/sdw-router/scripts/sdw_router.cjs');
+
+const FAKE_ISSUE_URL = 'https://github.com/org/repo/issues/4242';
+const PROMPT = 'create a spec for user notifications';
+
+// ---------------------------------------------------------------------------
+// Fixtures
+// ---------------------------------------------------------------------------
+
+function git(root, args) {
+  return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
+}
+
+function gitSnapshot(root) {
+  return {
+    status: git(root, ['status', '--porcelain']),
+    branch: git(root, ['branch', '--show-current'])
+  };
+}
+
+function installSkillDescriptor() {
+  const skillRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-router-skill-'));
+  const skillDir = path.join(skillRoot, 'skills', 'sdw-spec');
+  fs.mkdirSync(skillDir, { recursive: true });
+  const skillMdPath = path.join(skillDir, 'SKILL.md');
+  fs.writeFileSync(skillMdPath, '---\nname: sdw-spec\n---\n# sdw-spec\n', 'utf8');
+  return {
+    root: skillRoot,
+    skills: [{
+      name: 'sdw-spec',
+      path: skillDir,
+      skillMdPath,
+      hasSkillMd: true,
+      readable: true,
+      locationType: 'canonical',
+      invocationNames: ['sdw-spec'],
+      version: '0.0.0'
+    }]
+  };
+}
+
+function writeRunState(stateDir, name, status) {
+  const file = path.join(stateDir, name);
+  fs.writeFileSync(file, JSON.stringify({
+    runId: name.replace(/\.state\.json$/, ''),
+    specSlug: '00172-active-fixture',
+    status,
+    createdAt: '2026-12-15T00:00:00.000Z'
+  }, null, 2), 'utf8');
+}
+
+function writeBatchManifest(stateDir, name, status, itemStatuses) {
+  fs.writeFileSync(path.join(stateDir, name), JSON.stringify({
+    batchId: name.replace(/\.json$/, ''),
+    status,
+    createdAt: '2026-12-15T00:00:00.000Z',
+    items: itemStatuses.map((s, i) => ({ slug: `fixture-${i}`, status: s }))
+  }, null, 2), 'utf8');
+}
+
+function setupWorkspace({ active = true } = {}) {
+  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-router-issue-'));
+  git(tmpDir, ['init']);
+  git(tmpDir, ['config', 'user.name', 'SDW Test']);
+  git(tmpDir, ['config', 'user.email', 'tester@example.com']);
+
+  const sdwDir = path.join(tmpDir, '.sdw');
+  const specsDir = path.join(sdwDir, 'specs');
+  const stateDir = path.join(sdwDir, 'state');
+  fs.mkdirSync(specsDir, { recursive: true });
+  fs.mkdirSync(stateDir, { recursive: true });
+  fs.writeFileSync(path.join(sdwDir, 'config.json'), JSON.stringify({
+    specsDir: '{projectRoot}/.sdw/specs',
+    stateDir: '{projectRoot}/.sdw/state',
+    scmProvider: 'github'
+  }, null, 2), 'utf8');
+  fs.writeFileSync(path.join(specsDir, 'index.specs.md'), '# Spec Index\n\n| ID | Title |\n|---|---|\n', 'utf8');
+  fs.writeFileSync(path.join(tmpDir, 'README.md'), '# Test project\n', 'utf8');
+  if (active) {
+    writeRunState(stateDir, 'run-00172-active.state.json', 'in_progress');
+  }
+
+  git(tmpDir, ['add', '-A']);
+  git(tmpDir, ['commit', '-m', 'baseline']);
+  return { tmpDir, sdwDir, specsDir, stateDir, descriptor: installSkillDescriptor() };
+}
+
+function cleanupWorkspace(ws) {
+  fs.rmSync(ws.tmpDir, { recursive: true, force: true });
+  fs.rmSync(ws.descriptor.root, { recursive: true, force: true });
+}
+
+// A fake gh CLI makes the capability probe (command -v gh / gh auth status)
+// report installed+authenticated and makes `gh issue create` return a URL,
+// without touching a real provider or network.
+function installFakeGh(url) {
+  const binDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-fake-gh-'));
+  const logPath = path.join(binDir, 'invocations.log');
+  const script = [
+    '#!/bin/sh',
+    `printf '%s\\n' "$*" >> '${logPath}'`,
+    'if [ "$1" = "auth" ] && [ "$2" = "status" ]; then exit 0; fi',
+    `if [ "$1" = "issue" ] && [ "$2" = "create" ]; then printf '%s\\n' '${url}'; exit 0; fi`,
+    'exit 0',
+    ''
+  ].join('\n');
+  fs.writeFileSync(path.join(binDir, 'gh'), script, { mode: 0o755 });
+  return { binDir, logPath };
+}
+
+function withFakeGh(url, fn) {
+  const { binDir, logPath } = installFakeGh(url);
+  const originalPath = process.env.PATH;
+  process.env.PATH = `${binDir}${path.delimiter}${originalPath || ''}`;
+  try {
+    return fn({ logPath });
+  } finally {
+    if (originalPath === undefined) delete process.env.PATH;
+    else process.env.PATH = originalPath;
+    fs.rmSync(binDir, { recursive: true, force: true });
+  }
+}
+
+function callRoute(ws, prompt) {
+  const logs = [];
+  const originalLog = console.log;
+  console.log = (...args) => { logs.push(args.map(String).join(' ')); };
+  let route;
+  try {
+    route = sdwRouter.routePrompt(prompt, { root: ws.tmpDir, skills: ws.descriptor.skills });
+  } finally {
+    console.log = originalLog;
+  }
+  return { route, blob: `${JSON.stringify(route)}\n${logs.join('\n')}` };
+}
+
+function loadActiveHelper() {
+  const candidates = ['isRunOrBatchActive', 'isRunActive', 'detectActiveRunOrBatch'];
+  for (const name of candidates) {
+    if (typeof sdwRouter[name] === 'function') return sdwRouter[name];
+  }
+  throw new Error(
+    '00172 AC5: sdw_router.cjs must export isRunOrBatchActive(config) to detect an active run or batch.'
+  );
+}
+
+function activeFlag(value) {
+  if (typeof value === 'boolean') return value;
+  if (value && typeof value === 'object') {
+    if (typeof value.active === 'boolean') return value.active;
+    if (typeof value.isActive === 'boolean') return value.isActive;
+  }
+  return Boolean(value);
+}
+
+function isRemoteIssueRoute(route) {
+  if (!route) return false;
+  const opts = route.options || {};
+  const explicit = [opts.target, opts.subcommand, opts.mode, opts.destination, route.target, route.destination];
+  if (explicit.some(v => /^(scm|remote|issue|scm-issue|github-issue|ado-work-item)$/i.test(String(v || '')))) {
+    return true;
+  }
+  const blob = JSON.stringify(route);
+  return /["'](?:scm|remote)[-_ ]?issue["']/i.test(blob)
+    || /["']subcommand["']\s*:\s*["']issue["']/i.test(blob)
+    || /["']target["']\s*:\s*["']scm["']/i.test(blob);
+}
+
+function snapshotDir(dir) {
+  const out = {};
+  if (!fs.existsSync(dir)) return out;
+  for (const name of fs.readdirSync(dir).sort()) {
+    const full = path.join(dir, name);
+    out[name] = fs.statSync(full).isFile() ? fs.readFileSync(full, 'utf8') : '<dir>';
+  }
+  return out;
+}
+
+// ---------------------------------------------------------------------------
+// AC5: active run/batch detection (spec step 3)
+// ---------------------------------------------------------------------------
+
+test('00172 AC5: active run/batch detection is read-only across repeated attempts and legacy records', () => {
+  const isActive = loadActiveHelper();
+  const ws = setupWorkspace({ active: false });
+  const cfg = {
+    ...JSON.parse(fs.readFileSync(path.join(ws.sdwDir, 'config.json'), 'utf8')),
+    root: ws.tmpDir,
+    projectRoot: ws.tmpDir,
+    stateDir: ws.stateDir
+  };
+
+  const check = (expected, label) => {
+    const before = snapshotDir(ws.stateDir);
+    const got = activeFlag(isActive(cfg));
+    assert.deepStrictEqual(snapshotDir(ws.stateDir), before, 'detection must not mutate state files');
+    assert.strictEqual(got, expected, label);
+  };
+
+  try {
+    // Missing state directory reads inactive.
+    fs.rmSync(ws.stateDir, { recursive: true, force: true });
+    check(false, 'a missing state directory reads inactive');
+    fs.mkdirSync(ws.stateDir, { recursive: true });
+
+    // Empty state directory reads inactive.
+    check(false, 'an empty state directory reads inactive');
+
+    // Legacy run record with no new marker fields still drives activity from status.
+    writeRunState(ws.stateDir, 'run-legacy.state.json', 'in_progress');
+    check(true, 'a legacy in-progress run reads active');
+
+    // Repeated attempt with a distinct non-terminal status stays active.
+    writeRunState(ws.stateDir, 'run-legacy.state.json', 'awaiting_approval');
+    check(true, 'a second non-terminal status still reads active');
+
+    // Failure after completion: the same run flips terminal on a later attempt.
+    writeRunState(ws.stateDir, 'run-legacy.state.json', 'completed');
+    check(false, 'a completed run reads inactive on the next attempt');
+
+    fs.rmSync(path.join(ws.stateDir, 'run-legacy.state.json'), { force: true });
+    writeRunState(ws.stateDir, 'run-failed.state.json', 'failed');
+    check(false, 'a failed run reads inactive');
+
+    fs.rmSync(path.join(ws.stateDir, 'run-failed.state.json'), { force: true });
+    fs.writeFileSync(path.join(ws.stateDir, 'run-corrupt.state.json'), '{not json', 'utf8');
+    check(false, 'an unreadable run state reads inactive, not a crash');
+
+    fs.rmSync(path.join(ws.stateDir, 'run-corrupt.state.json'), { force: true });
+    writeBatchManifest(ws.stateDir, 'batch-paused.json', 'paused', ['in_progress']);
+    check(true, 'a paused batch with an in-flight item reads active');
+
+    fs.rmSync(path.join(ws.stateDir, 'batch-paused.json'), { force: true });
+    writeBatchManifest(ws.stateDir, 'batch-done.json', 'completed', []);
+    check(false, 'a completed batch reads inactive');
+  } finally {
+    cleanupWorkspace(ws);
+  }
+});
+
+// ---------------------------------------------------------------------------
+// AC5: active + configured + authenticated routing (spec steps 2 and 4)
+// ---------------------------------------------------------------------------
+
+test('00172 AC5: active run + configured + authenticated SCM routes authoring to the remote issue and leaves git byte-identical', () => {
+  const ws = setupWorkspace({ active: true });
+  try {
+    withFakeGh(FAKE_ISSUE_URL, ({ logPath }) => {
+      const before = gitSnapshot(ws.tmpDir);
+      const registryBefore = fs.readFileSync(path.join(ws.specsDir, 'index.specs.md'), 'utf8');
+      const specsBefore = fs.readdirSync(ws.specsDir).sort();
+
+      const { route, blob } = callRoute(ws, PROMPT);
+
+      assert.strictEqual(route && route.matched, true, 'an authoring prompt must still match the router');
+      assert.ok(!route.hasError, `routing must not error: ${JSON.stringify(route)}`);
+      assert.ok(
+        isRemoteIssueRoute(route),
+        `active + configured + authenticated work must route to the SCM issue path: ${JSON.stringify(route)}`
+      );
+      assert.ok(blob.includes(FAKE_ISSUE_URL), `the created issue URL must be reported: ${blob}`);
+
+      const invocations = fs.existsSync(logPath) ? fs.readFileSync(logPath, 'utf8') : '';
+      assert.match(invocations, /issue create/, 'the remote issue must actually be created through the provider CLI');
+
+      assert.deepStrictEqual(gitSnapshot(ws.tmpDir), before, 'git status and branch must stay byte-identical');
+      assert.strictEqual(
+        fs.readFileSync(path.join(ws.specsDir, 'index.specs.md'), 'utf8'),
+        registryBefore,
+        'the registry must stay byte-identical'
+      );
+      assert.deepStrictEqual(fs.readdirSync(ws.specsDir).sort(), specsBefore, 'no local spec may be written');
+    });
+  } finally {
+    cleanupWorkspace(ws);
+  }
+});
+
+test('00172 AC5: a paused batch with an in-flight item routes authoring to the remote issue', () => {
+  const ws = setupWorkspace({ active: false });
+  writeBatchManifest(ws.stateDir, 'batch-active.json', 'paused', ['in_progress']);
+  try {
+    withFakeGh(FAKE_ISSUE_URL, () => {
+      const { route, blob } = callRoute(ws, 'author a spec for csv export');
+      assert.strictEqual(route && route.matched, true);
+      assert.ok(isRemoteIssueRoute(route), `an active batch must route to the SCM issue path: ${JSON.stringify(route)}`);
+      assert.ok(blob.includes(FAKE_ISSUE_URL), `the issue URL must be reported: ${blob}`);
+    });
+  } finally {
+    cleanupWorkspace(ws);
+  }
+});
+
+test('00172 AC5: a terminal run on the next router turn routes authoring back to the local spec path', () => {
+  const ws = setupWorkspace({ active: false });
+  writeRunState(ws.stateDir, 'run-done.state.json', 'completed');
+  try {
+    withFakeGh(FAKE_ISSUE_URL, () => {
+      const { route } = callRoute(ws, 'create a spec for local fallback');
+      assert.strictEqual(route && route.matched, true);
+      assert.ok(!isRemoteIssueRoute(route), 'completed work must not route authoring to the remote issue');
+      assert.strictEqual(route.targetSkill, 'sdw-spec', 'inactive authoring stays on the local sdw-spec path');
+    });
+  } finally {
+    cleanupWorkspace(ws);
+  }
+});
diff --git a/tests/sdw_scm_provider.test.cjs b/tests/sdw_scm_provider.test.cjs
index 1a06b8e..4df00e9 100644
--- a/tests/sdw_scm_provider.test.cjs
+++ b/tests/sdw_scm_provider.test.cjs
@@ -12,6 +12,8 @@ const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
 const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
 const { resolveScmProvider, checkScmCapability, createScmProvider } = require('../skills/sdw-spec/scripts/scm_provider_contract.cjs');
 const { importRemoteSpec } = require('../skills/sdw-spec/scripts/spec_creator.cjs');
+// 00172 AC4: the base contract that providers must extend with createWorkItem.
+const { ScmProvider } = require('../skills/sdw-spec/scripts/providers/base.cjs');
 
 // Spec 027: wire the deterministic judge stub for unattended runs past Step 4.
 require('./fixtures/judge_env.cjs').installJudgeEnv();
@@ -1005,3 +1007,124 @@ test('sdw-scm-provider - 00125 AC1/AC3: GitHub and AzureDevOps render the resolv
     assert.ok(!ado.comment.includes('LLM model: sdw-ship-pr'), 'the skill name must never be posted as a model value');
   }
 });
+
+// ---------------------------------------------------------------------------
+// 00172 AC4: ScmProvider create contract.
+// The base contract declares createWorkItem; GitHub and Azure DevOps implement
+// it with their documented CLI argv and return a normalized {id,title,url,state}
+// item. Unsupported providers are refused with a named reason.
+// TDD RED: neither the base contract nor either provider implements create yet.
+// ---------------------------------------------------------------------------
+
+const ISSUE2424_URL = 'https://github.com/org/repo/issues/2424';
+const ADO7788_URL = 'https://dev.azure.com/myorg/myproj/_workitems/edit/7788';
+const AC4_BODY = `## Part 1 — For humans
+
+Goal: prove the provider create contract.
+Why: authoring during a run must reach the remote issue surface.
+User-visible change: createWorkItem returns a normalized item.
+
+## Part 2 — For the implementing agent
+
+### Acceptance Criteria
+
+- AC1: The provider shall return a normalized id and url.
+`;
+
+test('sdw-scm-provider - 00172 AC4: ScmProvider base declares createWorkItem with a named not-implemented error', async () => {
+  assert.strictEqual(
+    typeof ScmProvider.prototype.createWorkItem,
+    'function',
+    '00172 AC4: ScmProvider base contract must declare createWorkItem(options).'
+  );
+  const base = new ScmProvider();
+  await assert.rejects(
+    () => base.createWorkItem({ title: 'Base refusal', body: AC4_BODY }),
+    /createWorkItem must be implemented by provider/,
+    'the base createWorkItem must fail closed with a named reason'
+  );
+});
+
+test('sdw-scm-provider - 00172 AC4: GitHub createWorkItem uses gh issue create argv and returns normalized id/url', async () => {
+  const commands = [];
+  const provider = createScmProvider('github', {
+    executor: (cmd) => {
+      commands.push(cmd);
+      return `${ISSUE2424_URL}\n`;
+    }
+  });
+  assert.strictEqual(
+    typeof provider.createWorkItem,
+    'function',
+    '00172 AC4: GitHubProvider must implement createWorkItem(options).'
+  );
+
+  const item = await provider.createWorkItem({ title: 'Add OAuth login', body: AC4_BODY, label: 'security' });
+
+  const createCmd = commands.find(c => c.includes('gh issue create'));
+  assert.ok(createCmd, `00172 AC4: must invoke gh issue create, got: ${JSON.stringify(commands)}`);
+  assert.match(createCmd, /^gh issue create\b/, 'create argv starts with gh issue create');
+  assert.match(createCmd, /--title/, 'create argv carries --title');
+  assert.ok(createCmd.includes('Add OAuth login'), 'create argv carries the title value');
+  assert.match(createCmd, /--body-file/, 'create argv carries --body-file for the two-layer body');
+  assert.match(createCmd, /--label/, 'create argv carries --label when a label is supplied');
+  assert.ok(createCmd.includes('security'), 'create argv carries the label value');
+
+  assert.strictEqual(item.id, '2424', 'normalized id is the numeric issue id parsed from the URL');
+  assert.strictEqual(item.url, ISSUE2424_URL, 'normalized url is the URL returned by gh');
+  assert.strictEqual(item.title, 'Add OAuth login', 'normalized title is preserved');
+  assert.strictEqual(item.state, 'open', 'normalized state defaults to open');
+});
+
+test('sdw-scm-provider - 00172 AC4: Azure DevOps createWorkItem uses az work-item create argv and returns normalized id/url', async () => {
+  const commands = [];
+  const provider = createScmProvider('ado', {
+    executor: (cmd) => {
+      commands.push(cmd);
+      return JSON.stringify({
+        id: 7788,
+        fields: { 'System.Title': 'Fix login timeout', 'System.State': 'Active' },
+        _links: { html: { href: ADO7788_URL } }
+      });
+    }
+  });
+  assert.strictEqual(
+    typeof provider.createWorkItem,
+    'function',
+    '00172 AC4: AzureDevOpsProvider must implement createWorkItem(options).'
+  );
+
+  const item = await provider.createWorkItem({ title: 'Fix login timeout', body: AC4_BODY, type: 'Task' });
+
+  const createCmd = commands.find(c => c.includes('az boards work-item create'));
+  assert.ok(createCmd, `00172 AC4: must invoke az boards work-item create, got: ${JSON.stringify(commands)}`);
+  assert.match(createCmd, /az boards work-item create/, 'create argv starts with az boards work-item create');
+  assert.match(createCmd, /--type/, 'create argv carries --type');
+  assert.match(createCmd, /--title/, 'create argv carries --title');
+  assert.match(createCmd, /--description/, 'create argv carries --description for the two-layer body');
+
+  assert.strictEqual(item.id, '7788', 'normalized id is the work item id');
+  assert.strictEqual(item.url, ADO7788_URL, 'normalized url is the web link returned by az');
+  assert.strictEqual(item.title, 'Fix login timeout', 'normalized title is preserved');
+  assert.strictEqual(item.state, 'active', 'normalized state is lowercased from System.State');
+});
+
+test('sdw-scm-provider - 00172 AC4: none and unsupported providers are refused with a named reason', () => {
+  let noneError = null;
+  try {
+    createScmProvider('none', { executor: () => { throw new Error('must not reach a CLI'); } });
+  } catch (err) {
+    noneError = err;
+  }
+  assert.ok(noneError, '00172 AC4: createScmProvider must refuse the none provider');
+  assert.match(noneError.message, /none/, 'the refusal must name the provider "none"');
+
+  let unknownError = null;
+  try {
+    createScmProvider('gitlab', { executor: () => { throw new Error('must not reach a CLI'); } });
+  } catch (err) {
+    unknownError = err;
+  }
+  assert.ok(unknownError, '00172 AC4: createScmProvider must refuse an unsupported provider');
+  assert.match(unknownError.message, /gitlab/, 'the refusal must name the unsupported provider');
+});
diff --git a/tests/sdw_spec_dual_layer_areas.test.cjs b/tests/sdw_spec_dual_layer_areas.test.cjs
index fc8811d..d66d6bc 100644
--- a/tests/sdw_spec_dual_layer_areas.test.cjs
+++ b/tests/sdw_spec_dual_layer_areas.test.cjs
@@ -15,9 +15,103 @@ const fs = require('fs');
 const path = require('path');
 
 const validateSpec = require('../skills/sdw-spec/scripts/validate_spec.cjs');
-const { validate } = validateSpec;
+const { validate, dualLayerFindings } = validateSpec;
 const creator = require('../skills/sdw-spec/scripts/spec_creator.cjs');
 
+// 00172-a AC1/AC2 create surface. The implementation may expose the remote
+// authoring path as `createRemoteIssue`, `createScmIssue`, or
+// `authorRemoteIssue`; all three names resolve to the same contract.
+function loadCreateRemoteIssue() {
+  const fn = creator.createRemoteIssue || creator.createScmIssue || creator.authorRemoteIssue;
+  if (typeof fn !== 'function') {
+    throw new Error('00172 AC1/AC2: spec_creator.cjs must export the remote-only create surface (createRemoteIssue(options)).');
+  }
+  return fn;
+}
+
+function authoredIssueBody() {
+  return `---
+id: null
+slug: 00172-scm-area-fixture
+title: "SCM issue area fixture"
+source: github
+type: feature
+status: draft
+specDate: 2026-12-15
+---
+
+# Specification — SCM issue area fixture
+
+${AREA1}
+
+Goal: Keep the authored Part 1 narrative in the SCM issue body.
+Why: One two-layer format serves local specs and remote issues.
+User-visible change: An issue shows the same pinned areas as a local spec.
+Scope: The SCM issue create path and its validation gate.
+Out of scope: A second issue template or a parallel validator.
+Human-owned decisions: Part 2 stays the only home for normative criteria.
+
+## Description
+
+The body is authored once through the existing two-layer scaffold.
+
+### Design Intent
+
+Reuse the 00149 format instead of inventing an issue_standard template.
+
+### Prior Work Sweep
+
+Reviewed the existing dual-layer scaffold before authoring this issue body.
+
+${AREA2}
+
+### Steps
+
+1. Render the issue body with synthesizeCanonicalSpec().
+   Done when: both pinned area headings are present in order.
+2. Validate the body before any remote create call.
+   Done when: a near-miss marker fails closed with the dual-layer error.
+
+Exact files and symbols: skills/sdw-spec/scripts/spec_creator.cjs synthesizeCanonicalSpec(), skills/sdw-spec/scripts/validate_spec.cjs validate().
+
+### Acceptance Criteria
+
+- AC1: The system shall render SCM issue bodies through the existing two-layer scaffold.
+- AC2: The system shall keep normative EARS criteria only in Part 2.
+
+### Invariants & Edge Cases
+
+- Producers: the remote-only create surface.
+- Consumers: the SCM provider and sdw-spec import.
+- Ordering keys: Part 2 checklist order is normative.
+- Legacy data: single-layer issues keep today's behavior.
+- Multi-attempt and failure-after-success sequences: a refused create leaves no remote item.
+
+### Negative scenarios
+
+- A near-miss marker is refused before createWorkItem runs.
+
+### Validation commands
+
+- \`node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>\`
+
+## Memory Reconciliation
+
+- Consulted: the existing dual-layer spec standard.
+- Fixed by this spec: n/a because this is an issue-body fixture.
+- Not fixed: n/a because no defect is asserted by the fixture.
+`;
+}
+
+function capturingProvider(calls) {
+  return {
+    async createWorkItem(options) {
+      calls.push(options);
+      return { id: '42', title: options.title || '', url: 'https://github.com/org/repo/issues/42', state: 'open' };
+    },
+  };
+}
+
 const AREA1 = '## Part 1 — For humans';
 const AREA2 = '## Part 2 — For the implementing agent';
 
@@ -215,3 +309,48 @@ test('00149 legacy + read-only: single-layer spec without markers validates as t
   const partialRes = validate(partial, { mode: 'authoring' });
   assert.equal(partialRes.ok, false, 'partial area markers must fail closed instead of a silent legacy read (exact fallback false)');
 });
+
+// --- 00172-a AC1: SCM issues use the existing two-layer format ------------
+
+test('00172 AC1: SCM issue creation sends the pinned two-layer body with normative criteria in Part 2', async () => {
+  const createRemoteIssue = loadCreateRemoteIssue();
+  const calls = [];
+  const body = authoredIssueBody();
+
+  await createRemoteIssue({
+    title: 'SCM issue area fixture',
+    body,
+    scmProvider: capturingProvider(calls),
+    provider: capturingProvider(calls),
+  });
+
+  assert.equal(calls.length, 1, 'exactly one remote create call is made for a valid body');
+  assert.equal(typeof calls[0].body, 'string', 'createWorkItem receives the rendered body as a string');
+  assert.ok(calls[0].body.includes(AREA1), `issue body must carry the pinned Area 1 heading ${AREA1}`);
+  assert.ok(calls[0].body.includes(AREA2), `issue body must carry the pinned Area 2 heading ${AREA2}`);
+  assert.ok(calls[0].body.indexOf(AREA1) < calls[0].body.indexOf(AREA2), 'Area 1 must precede Area 2 in the issue body');
+  assert.equal(calls[0].body, body, 'the issue body must be the authored dual-layer body, not a re-templated variant');
+
+  const area2 = calls[0].body.slice(calls[0].body.indexOf(AREA2) + AREA2.length);
+  const acLines = area2.match(/^- AC\d+:[^\r\n]*$/gm) || [];
+  assert.ok(acLines.length >= 2, 'Part 2 must carry normative EARS criteria');
+  for (const line of acLines) {
+    assert.match(line, /^-\s+AC\d+:\s+.*\bshall\b/i, `Part 2 criterion must be EARS wording: ${line}`);
+  }
+
+  // The existing validator, not a second issue validator, recognizes the body.
+  const dual = dualLayerFindings(calls[0].body, 'authoring');
+  assert.equal(dual.format, 'dual-layer', 'the existing dual-layer detector must read the issue body exactly "dual-layer"');
+  assert.deepEqual(dual.errors, [], 'the issue body must have no structural dual-layer findings');
+});
+
+test('00172 AC1: no new issue/spec template is introduced for SCM issues', () => {
+  const refsDir = path.join(__dirname, '..', 'skills', 'sdw-spec', 'references');
+  const files = fs.readdirSync(refsDir);
+  const issueTemplates = files.filter((f) => /issue.*standard|standard.*issue/i.test(f));
+  assert.deepEqual(issueTemplates, [], 'no issue_standard template may be added; SCM issues reuse the spec format');
+
+  const standard = fs.readFileSync(path.join(refsDir, 'spec_standard.md'), 'utf8');
+  assert.ok(standard.includes(AREA1), 'the reused spec standard still pins Area 1');
+  assert.ok(standard.includes(AREA2), 'the reused spec standard still pins Area 2');
+});
diff --git a/tests/sdw_spec_dual_layer_workflows.test.cjs b/tests/sdw_spec_dual_layer_workflows.test.cjs
index f5a0abb..5b2d14b 100644
--- a/tests/sdw_spec_dual_layer_workflows.test.cjs
+++ b/tests/sdw_spec_dual_layer_workflows.test.cjs
@@ -31,6 +31,25 @@ const { validate } = validateSpec;
 const creator = require('../skills/sdw-spec/scripts/spec_creator.cjs');
 const sdwSpec = require('../skills/sdw-spec/scripts/sdw_spec.cjs');
 
+// 00172-a AC2 create surface. Accepted export names mirror the areas file;
+// all resolve to the same remote-only authoring contract.
+function loadRemoteCreate() {
+  const fn = creator.createRemoteIssue || creator.createScmIssue || creator.authorRemoteIssue;
+  if (typeof fn !== 'function') {
+    throw new Error('00172 AC2: spec_creator.cjs must export the remote-only create surface (createRemoteIssue(options)).');
+  }
+  return fn;
+}
+
+function issueProviderSpy(calls) {
+  return {
+    async createWorkItem(options) {
+      calls.push(options);
+      return { id: '42', title: options.title || '', url: 'https://github.com/org/repo/issues/42', state: 'open' };
+    },
+  };
+}
+
 const AREA1 = '## Part 1 — For humans';
 const AREA2 = '## Part 2 — For the implementing agent';
 
@@ -339,3 +358,57 @@ test('00149 AC5+AC6 consumer (sdw-spec validate): subcommand exit codes follow a
   const goodCode = sdwSpec.cmdValidate({ target: good, mode: 'authoring' });
   assert.equal(goodCode, 0, 'legacy single-layer spec exits exactly 0 through the sdw-spec validate consumer');
 });
+
+// --- 00172-a AC2: malformed/partial markers fail closed before remote create -
+
+async function expectRemoteRefusal(createRemoteIssue, body, codeRe, calls, label) {
+  const before = body;
+  await assert.rejects(
+    () => createRemoteIssue({
+      title: label,
+      body,
+      scmProvider: issueProviderSpy(calls),
+      provider: issueProviderSpy(calls),
+    }),
+    (err) => {
+      assert.match(err.message, codeRe, `${label} must report the existing dual-layer near-miss error`);
+      return true;
+    }
+  );
+  assert.equal(calls.length, 0, `${label} must refuse before createWorkItem runs`);
+  assert.equal(body, before, `${label} validation is read-only on its input body`);
+}
+
+test('00172 AC2: near-miss "## Part 1: For humans" marker is refused before gh issue create runs', async () => {
+  const createRemoteIssue = loadRemoteCreate();
+  const calls = [];
+  const nearMiss = dualLayerWellFormed().replace(AREA1, '## Part 1: For humans');
+  await expectRemoteRefusal(createRemoteIssue, nearMiss, /area-malformed/, calls, 'near-miss Area 1 marker');
+});
+
+test('00172 AC2: body missing Area 2 is refused with area-missing before createWorkItem runs', async () => {
+  const createRemoteIssue = loadRemoteCreate();
+  const calls = [];
+  const missing = `${frontmatter('00172-missing-a2')}\n# Specification — Dual layer fixture\n\n${AREA1}\n\n${area1Prose()}\n`;
+  await expectRemoteRefusal(createRemoteIssue, missing, /area-missing/, calls, 'missing Area 2');
+});
+
+test('00172 AC2 multi-attempt: distinct near-miss errors refuse twice, then a valid body creates exactly once', async () => {
+  const createRemoteIssue = loadRemoteCreate();
+  const calls = [];
+  const nearMiss = dualLayerWellFormed().replace(AREA1, '## Part 2 - For the implementing agent');
+  const missing = `${frontmatter('00172-missing-a2')}\n# Specification — Dual layer fixture\n\n${AREA1}\n\n${area1Prose()}\n`;
+
+  await expectRemoteRefusal(createRemoteIssue, nearMiss, /area-malformed/, calls, 'first attempt: malformed marker');
+  await expectRemoteRefusal(createRemoteIssue, missing, /area-missing/, calls, 'second attempt: missing Area 2');
+  assert.equal(calls.length, 0, 'neither failed attempt may create a remote issue');
+
+  // Failure after completion: the two refusals do not poison a later valid authoring.
+  await createRemoteIssue({
+    title: 'valid after two refusals',
+    body: dualLayerWellFormed(),
+    scmProvider: issueProviderSpy(calls),
+    provider: issueProviderSpy(calls),
+  });
+  assert.equal(calls.length, 1, 'a valid body after two refusals creates exactly one remote issue');
+});
diff --git a/tests/sdw_spec_issue_roundtrip.test.cjs b/tests/sdw_spec_issue_roundtrip.test.cjs
new file mode 100644
index 0000000..5052272
--- /dev/null
+++ b/tests/sdw_spec_issue_roundtrip.test.cjs
@@ -0,0 +1,247 @@
+'use strict';
+
+// 00172-a AC3 (Test Authoring, Core Logic & Foundation).
+// TDD RED: importRemoteSpec() currently regenerates a fresh dual-layer
+// scaffold from item.description / item.acceptanceCriteria, so an authored
+// SCM issue body loses its Part 1 narrative and its Part 2 criterion
+// count, order, and wording. Every assertion below pins the round-trip
+// preservation this split must deliver.
+//
+// Contract handed to task-1-impl:
+// - `gh issue view` returns the authored dual-layer body as item.description;
+//   this fixture feeds that exact shape through a fake provider.
+// - importRemoteSpec() must preserve an already-dual-layer body, adding only
+//   the normal import envelope (frontmatter + registry row), then pass
+//   authoring validation on the dual-layer path.
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const fs = require('fs');
+const os = require('os');
+const path = require('path');
+
+const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
+const { importRemoteSpec } = require('../skills/sdw-spec/scripts/spec_creator.cjs');
+const validateSpec = require('../skills/sdw-spec/scripts/validate_spec.cjs');
+const { validate } = validateSpec;
+const { extractAcceptanceCriteria } = require('../skills/sdw-spec/scripts/providers/base.cjs');
+
+const AREA1 = '## Part 1 — For humans';
+const AREA2 = '## Part 2 — For the implementing agent';
+const NARRATIVE_LINES = [
+  'Goal: Preserve the authored Part 1 narrative verbatim through SCM issue import.',
+  'Why: Rework after import wastes a review round and loses reviewer intent.',
+  'User-visible change: Authors see identical two areas in an issue and a local spec.',
+  'Scope: SCM issue authoring and later import of that issue.',
+  'Out of scope: Auto-importing a created issue; legacy free-form issues keep today\'s behavior.',
+  'Human-owned decisions: The pinned area headings and Part 2 criterion order stay authoritative.',
+];
+const EXPECTED_ACS = [
+  '- AC1: The system shall preserve the first authored criterion verbatim.',
+  '- AC2: When the issue body is imported, the system shall keep the second criterion in position two.',
+  '- AC3: The system shall retain the third criterion wording without paraphrase.',
+];
+
+// The body as `gh issue view --json body` would return for an issue authored
+// through the new SCM path. No frontmatter: the importer adds that envelope.
+function authoredIssueBody(acs = EXPECTED_ACS) {
+  return `# Specification — Round trip issue fixture
+
+${AREA1}
+
+${NARRATIVE_LINES.join('\n')}
+
+## Description
+
+The issue body is authored once and imported later without rewriting its narrative.
+
+### Design Intent
+
+One shared dual-layer format for local specs and SCM issues.
+
+### Prior Work Sweep
+
+Reviewed existing dual-layer spec authoring before drafting this fixture.
+
+${AREA2}
+
+### Steps
+
+1. Build the SCM issue body from the existing two-layer scaffold.
+   Done when: the pinned area headings are present in order.
+2. Validate the body in authoring mode before any remote call.
+   Done when: a near-miss marker fails closed with the dual-layer validation error.
+
+Exact files and symbols: skills/sdw-spec/scripts/spec_creator.cjs synthesizeCanonicalSpec(), skills/sdw-spec/scripts/validate_spec.cjs validate().
+
+### Acceptance Criteria
+
+${acs.join('\n')}
+
+### Invariants & Edge Cases
+
+- Producers: the SCM issue create path and the authored issue body.
+- Consumers: sdw-spec import and the authoring validator.
+- Ordering keys: Part 2 checklist order is preserved verbatim through import.
+- Legacy data: single-layer specs and free-form issues keep their import behavior.
+- Multi-attempt and failure-after-success sequences: a refused create leaves no remote item and can be retried.
+
+### Negative scenarios
+
+- A near-miss marker is refused with area-malformed before creation.
+- A missing Area 2 is refused with area-missing before creation.
+
+### Validation commands
+
+- \`node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>\`
+
+## Out of Scope
+
+| Feature | Reason |
+|---------|--------|
+| Auto-import | Import stays an explicit later step |
+
+## Assumptions & Open Questions
+
+| Assumption | Chosen default | Rationale | Confirmed |
+|------------|----------------|-----------|-----------|
+| Dual layer reuse | Reuse the existing spec format | One format avoids rework | y |
+
+## Invariants & Edge Cases
+
+- Producers: the SCM issue create path and the authored issue body.
+- Consumers: sdw-spec import and the authoring validator.
+- Ordering keys: Part 2 checklist order is preserved verbatim through import.
+- Legacy data: single-layer specs and free-form issues keep their import behavior.
+- Multi-attempt and failure-after-success sequences: a refused create leaves no remote item and can be retried.
+
+## Memory Reconciliation
+
+- Consulted: the dual-layer spec authoring standard.
+- Fixed by this spec: n/a because this is a round-trip fixture.
+- Not fixed: n/a because no defect is asserted by the fixture.
+`;
+}
+
+function makeRepo(t) {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), '00172-roundtrip-'));
+  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
+  sdwConfig.cmdInit({ root, force: true });
+  const cfgPath = path.join(root, '.sdw', 'config.json');
+  const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
+  cfg.scmProvider = 'github';
+  fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2), 'utf8');
+  return root;
+}
+
+function fakeIssueProvider(body) {
+  return {
+    async fetchWorkItem() {
+      return {
+        id: '42',
+        title: 'Round trip issue fixture',
+        description: body,
+        acceptanceCriteria: extractAcceptanceCriteria(body),
+        source: 'github',
+        repo: 'jpolvora/spec-driven-workflow',
+        url: 'https://github.com/jpolvora/spec-driven-workflow/issues/42',
+        state: 'open',
+        tags: [],
+      };
+    },
+    async createWorkItem() {
+      throw new Error('createWorkItem must not be called by import.');
+    },
+  };
+}
+
+async function importBody(t, body, root = makeRepo(t)) {
+  const imported = await importRemoteSpec({
+    root,
+    id: '42',
+    provider: 'github',
+    scmProvider: fakeIssueProvider(body),
+  });
+  return { imported, content: fs.readFileSync(imported.filePath, 'utf8') };
+}
+
+function areaBody(content, heading, other) {
+  const start = content.indexOf(heading);
+  assert.ok(start >= 0, `heading present: ${heading}`);
+  const after = content.slice(start + heading.length);
+  const end = after.indexOf(other);
+  return end < 0 ? after : after.slice(0, end);
+}
+
+function acLines(content) {
+  return content.match(/^- AC\d+:[^\r\n]*$/gm) || [];
+}
+
+// Sanity: the authored issue body becomes authoring-valid once the importer
+// adds only its frontmatter envelope. If this fails the fixture itself is
+// wrong, not the implementation under test.
+test('00172 AC3 fixture: authored issue body is dual-layer-valid with the import envelope', () => {
+  const envelope = `---\nid: "42"\nslug: 00172-us-42-round-trip\ntitle: "Round trip issue fixture"\nsource: github\nsourceIssue: "42"\nsourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/42\ntype: feature\nstatus: draft\nspecDate: 2026-12-15\n---\n\n`;
+  const res = validate(envelope + authoredIssueBody(), { mode: 'authoring' });
+  assert.equal(res.ok, true, `fixture must be authoring-valid after the envelope: ${JSON.stringify(res.errors)}`);
+  assert.equal(res.format, 'dual-layer', 'fixture reads exactly "dual-layer"');
+});
+
+test('00172 AC3: import preserves the Part 1 narrative verbatim', async (t) => {
+  const body = authoredIssueBody();
+  const { content } = await importBody(t, body);
+
+  const authoredP1 = areaBody(body, AREA1, AREA2).trim();
+  const importedP1 = areaBody(content, AREA1, AREA2).trim();
+  assert.equal(importedP1, authoredP1, 'Part 1 prose must survive import verbatim, not be replaced by a scaffold summary');
+  for (const line of NARRATIVE_LINES) {
+    assert.ok(importedP1.includes(line), `Part 1 must keep the authored line verbatim: ${line}`);
+  }
+  assert.ok(!importedP1.includes('Goal: Deliver '), 'import must not substitute the generic canonical-scaffold narrative');
+});
+
+test('00172 AC3: import preserves Part 2 acceptance-criteria count, order, and wording', async (t) => {
+  const body = authoredIssueBody();
+  const { content } = await importBody(t, body);
+
+  assert.deepEqual(acLines(content), EXPECTED_ACS, 'Part 2 ACs must keep exact count, order, and wording');
+  assert.equal(acLines(content).length, 3, 'Part 2 must carry exactly the three authored criteria, no fabricated extras');
+  assert.ok(!acLines(content).some((l) => /^- AC4:/.test(l)), 'import must not invent a fourth criterion');
+  assert.deepEqual(extractAcceptanceCriteria(content), EXPECTED_ACS.map((l) => l.replace(/^- AC\d+:\s*/, '')), 'extracted ACs must match the authored text verbatim');
+});
+
+test('00172 AC3: imported issue passes authoring validation on the dual-layer path', async (t) => {
+  const { content } = await importBody(t, authoredIssueBody());
+  const res = validate(content, { mode: 'authoring' });
+  assert.equal(res.format, 'dual-layer', 'the imported spec must read exactly "dual-layer"');
+  assert.equal(res.ok, true, `imported spec must pass authoring validation: ${JSON.stringify(res.errors)}`);
+  assert.deepEqual(res.errors, [], 'no authoring error may remain after the import envelope');
+});
+
+test('00172 AC3 multi-attempt: repeated imports preserve the same narrative and criteria', async (t) => {
+  const body = authoredIssueBody();
+  const first = await importBody(t, body);
+  const second = await importBody(t, body);
+
+  assert.equal(areaBody(first.content, AREA1, AREA2), areaBody(second.content, AREA1, AREA2), 'repeated imports must preserve identical Part 1 prose');
+  assert.deepEqual(acLines(first.content), acLines(second.content), 'repeated imports must preserve identical Part 2 criteria');
+  assert.deepEqual(acLines(first.content), EXPECTED_ACS, 'both attempts pin the authored criteria, never a regeneration');
+});
+
+test('00172 AC3 failure-after-success: a refused second import leaves the first spec byte-identical', async (t) => {
+  const root = makeRepo(t);
+  const body = authoredIssueBody();
+  const { content } = await importBody(t, body, root);
+  const pathToFirst = path.join(root, '.sdw', 'specs');
+
+  await assert.rejects(
+    () => importRemoteSpec({ root, id: '42', provider: 'github', scmProvider: fakeIssueProvider(body) }),
+    /already exists on disk/,
+    'a second import without --force keeps failing closed'
+  );
+
+  const files = fs.readdirSync(pathToFirst).filter((f) => f.endsWith('.md') && f !== 'index.specs.md');
+  assert.equal(files.length, 1, 'the refused retry must add no second specification');
+  const after = fs.readFileSync(path.join(pathToFirst, files[0]), 'utf8');
+  assert.equal(after, content, 'the failed retry must leave the successful import byte-identical');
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
