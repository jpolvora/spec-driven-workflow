# Conformance judge — 00086-skill-evals

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (13)
- AC1: The system shall provide an eval file named evals.json inside every product skill directory under skills/.
- AC2: The system shall require each eval file to declare a `skill_name` equal to the skill folder name and a non-empty `evals` array.
- AC3: The system shall require each eval case to declare `id`, `prompt`, `expected_output`, and `assertions` with no additional keys.
- AC4: The system shall require at least two eval cases per skill.
- AC5: The system shall require at least three non-empty assertions per eval case.
- AC6: The system shall require unique integer `id` values starting at 1 within each eval file.
- AC7: When `node scripts/validate_evals.cjs` executes, the system shall validate every eval file and print the validated file count.
- AC8: If an eval file is missing, unreadable, or violates the contract, then the system shall exit non-zero and name the file and the failing field.
- AC9: When `node scripts/verify_skills.cjs verify` executes, the system shall run eval validation and fail packaging on any eval violation.
- AC10: When `node scripts/validate_evals.cjs --json` executes, the system shall emit structured JSON with `ok`, `files`, `skills`, and `errors`.
- AC11: The system shall keep eval prompts and assertions harness-neutral, without hardcoded product versions, model names, or absolute consumer paths.
- AC12: The system shall document the eval location, contract, and authoring rules in `skills/sdw-doctor/references/evals.md` and link that document from `skills/sdw-doctor/SKILL.md`.
- AC13: The system shall not provide a bulk eval generator that rewrites hand-authored eval cases.

## Code diff (20 file(s), 57678 byte(s))

### Touched files
- .sdw/config.json
- scripts/validate_evals.cjs
- scripts/verify_skills.cjs
- skills/sdw-batch/evals/evals.json
- skills/sdw-changelog/evals/evals.json
- skills/sdw-code-review/evals/evals.json
- skills/sdw-config/evals/evals.json
- skills/sdw-doctor/SKILL.md
- skills/sdw-doctor/evals/evals.json
- skills/sdw-doctor/references/evals.md
- skills/sdw-fixer/evals/evals.json
- skills/sdw-memory/evals/evals.json
- skills/sdw-retro/evals/evals.json
- skills/sdw-router/evals/evals.json
- skills/sdw-rules/evals/evals.json
- skills/sdw-run/evals/evals.json
- skills/sdw-security-checks/evals/evals.json
- skills/sdw-ship-pr/evals/evals.json
- skills/sdw-spec/evals/evals.json
- tests/sdw_evals.test.cjs

```diff
diff --git a/.sdw/config.json b/.sdw/config.json
index 6a2de14..6f6ea2c 100644
--- a/.sdw/config.json
+++ b/.sdw/config.json
@@ -78,42 +78,15 @@
   "reviewFixCommand": "",
   "maxPreemptions": 10,
   "llmConfig": {
-    "orch": {
-      "model": "opencode-go/qwen3.8-max",
-      "effort": "high"
-    },
-    "implement": {
-      "model": "opencode-go/deepseek-v4.1-flash",
-      "effort": "high"
-    },
-    "test": {
-      "model": "opencode-go/mimo-v2.6-flash",
-      "effort": "low"
-    },
-    "judge": {
-      "model": "opencode-go/gemini-4-argon",
-      "effort": "high"
-    },
-    "reviewer": {
-      "model": "opencode-go/kimi-k3.1-pro",
-      "effort": "high"
-    },
-    "fixer": {
-      "model": "opencode-go/deepseek-v4-pro",
-      "effort": "high"
-    },
-    "ship": {
-      "model": "opencode-go/glm-5.3-flash",
-      "effort": "low"
-    },
-    "retro": {
-      "model": "opencode-go/glm-5.3",
-      "effort": "medium"
-    },
-    "refine": {
-      "model": "opencode-go/deepseek-v4.1-flash",
-      "effort": "low"
-    }
+    "orch": "current",
+    "implement": "current",
+    "test": "current",
+    "judge": "current",
+    "reviewer": "current",
+    "fixer": "current",
+    "ship": "current",
+    "retro": "current",
+    "refine": "current"
   },
   "retro": {
     "enabled": true,
diff --git a/scripts/validate_evals.cjs b/scripts/validate_evals.cjs
new file mode 100644
index 0000000..a825153
--- /dev/null
+++ b/scripts/validate_evals.cjs
@@ -0,0 +1,199 @@
+#!/usr/bin/env node
+'use strict';
+
+const fs = require('fs');
+const path = require('path');
+
+const FILE_KEYS = ['evals', 'skill_name'];
+const CASE_KEYS = ['assertions', 'expected_output', 'id', 'prompt'];
+
+function findProjectRoot(startDir) {
+  let curr = path.resolve(startDir || process.cwd());
+  while (true) {
+    if (fs.existsSync(path.join(curr, 'skills')) && fs.existsSync(path.join(curr, 'package.json'))) {
+      return curr;
+    }
+    if (fs.existsSync(path.join(curr, 'skills')) && fs.existsSync(path.join(curr, '.sdw'))) {
+      return curr;
+    }
+    const parent = path.dirname(curr);
+    if (parent === curr) break;
+    curr = parent;
+  }
+  return path.resolve(startDir || process.cwd());
+}
+
+function productSkillNames(root) {
+  const skillsDir = path.join(root, 'skills');
+  if (!fs.existsSync(skillsDir) || !fs.statSync(skillsDir).isDirectory()) return null;
+  return fs.readdirSync(skillsDir, { withFileTypes: true })
+    .filter(e => e.isDirectory() && fs.existsSync(path.join(skillsDir, e.name, 'SKILL.md')))
+    .map(e => e.name)
+    .sort();
+}
+
+function isPlainObject(value) {
+  return value !== null && typeof value === 'object' && !Array.isArray(value);
+}
+
+function validateFile(rel, data, skillName, errors) {
+  if (!isPlainObject(data)) {
+    errors.push(rel + ': document: must be a JSON object');
+    return;
+  }
+
+  for (const key of Object.keys(data)) {
+    if (!FILE_KEYS.includes(key)) errors.push(rel + ': ' + key + ': unknown key');
+  }
+
+  if (typeof data.skill_name !== 'string') {
+    errors.push(rel + ': skill_name: must be a string');
+  } else if (data.skill_name !== skillName) {
+    errors.push(rel + ': skill_name: skill_name mismatch, expected "' + skillName + '", got "' + data.skill_name + '"');
+  }
+
+  if (!Array.isArray(data.evals)) {
+    errors.push(rel + ': evals: must be an array');
+    return;
+  }
+  if (data.evals.length === 0) {
+    errors.push(rel + ': evals: must be a non-empty array');
+    return;
+  }
+  if (data.evals.length < 2) {
+    errors.push(rel + ': evals: fewer than 2 eval cases (got ' + data.evals.length + ')');
+  }
+
+  const ids = [];
+  data.evals.forEach((item, i) => {
+    const where = rel + ': evals[' + i + ']';
+    if (!isPlainObject(item)) {
+      errors.push(where + ': must be an object');
+      return;
+    }
+    for (const key of Object.keys(item)) {
+      if (!CASE_KEYS.includes(key)) errors.push(where + ': ' + key + ': unknown key');
+    }
+    for (const key of CASE_KEYS) {
+      if (!(key in item)) errors.push(where + ': ' + key + ': missing key');
+    }
+    if (typeof item.prompt !== 'string' || !item.prompt.trim()) {
+      errors.push(where + ': prompt: must be a non-empty string');
+    }
+    if (typeof item.expected_output !== 'string' || !item.expected_output.trim()) {
+      errors.push(where + ': expected_output: must be a non-empty string');
+    }
+    if (!Array.isArray(item.assertions)) {
+      errors.push(where + ': assertions: must be an array');
+    } else {
+      if (item.assertions.length < 3) {
+        errors.push(where + ': assertions: fewer than 3 assertions (got ' + item.assertions.length + ')');
+      }
+      item.assertions.forEach((assertion, j) => {
+        if (typeof assertion !== 'string' || !assertion.trim()) {
+          errors.push(where + ': assertions[' + j + ']: empty assertion');
+        }
+      });
+    }
+    if (!Number.isInteger(item.id) || item.id < 1) {
+      errors.push(where + ': id: invalid id ' + JSON.stringify(item.id) + ' (must be an integer starting at 1)');
+    } else {
+      ids.push(item.id);
+    }
+  });
+
+  if (ids.length !== data.evals.length) return;
+  if (new Set(ids).size !== ids.length) {
+    errors.push(rel + ': id: invalid id, values must be unique (got ' + ids.join(', ') + ')');
+    return;
+  }
+  const sorted = [...ids].sort((a, b) => a - b);
+  const expected = ids.map((_, i) => i + 1);
+  if (sorted.some((id, i) => id !== expected[i])) {
+    errors.push(rel + ': id: invalid id, values must run consecutively from 1 (got ' + ids.join(', ') + ')');
+  }
+}
+
+function validateEvals(options = {}) {
+  const root = path.resolve(options.root || findProjectRoot(process.cwd()));
+  const errors = [];
+  const skillNames = productSkillNames(root);
+  if (!skillNames) {
+    return { ok: false, root: root.replace(/\\/g, '/'), files: 0, skills: 0, errors: ['(skills): core: skills/ directory not found'] };
+  }
+
+  let files = 0;
+  for (const skillName of skillNames) {
+    const rel = 'skills/' + skillName + '/evals/evals.json';
+    const file = path.join(root, 'skills', skillName, 'evals', 'evals.json');
+    if (!fs.existsSync(file)) {
+      errors.push(rel + ': file: missing eval file');
+      continue;
+    }
+    files += 1;
+    let data;
+    try {
+      data = JSON.parse(fs.readFileSync(file, 'utf8'));
+    } catch (err) {
+      errors.push(rel + ': json: ' + err.message);
+      continue;
+    }
+    validateFile(rel, data, skillName, errors);
+  }
+
+  return {
+    ok: errors.length === 0,
+    root: root.replace(/\\/g, '/'),
+    files,
+    skills: skillNames.length,
+    errors
+  };
+}
+
+function printUsage() {
+  console.log('Usage: node scripts/validate_evals.cjs [--root <path>] [--json]');
+}
+
+function main() {
+  const argv = process.argv.slice(2);
+  let root = null;
+  let json = false;
+
+  for (let i = 0; i < argv.length; i++) {
+    const arg = argv[i];
+    if (arg === '--json') json = true;
+    else if (arg === '--help' || arg === '-h') {
+      printUsage();
+      process.exit(0);
+    } else if (arg === '--root') root = argv[++i];
+    else if (arg.startsWith('--root=')) root = arg.slice(7);
+    else {
+      console.error('Unknown argument: ' + arg);
+      process.exit(1);
+    }
+  }
+
+  const result = validateEvals({ root });
+
+  if (json) {
+    console.log(JSON.stringify(result, null, 2));
+  } else if (result.ok) {
+    console.log('Validated ' + result.files + ' eval files across ' + result.skills + ' skills');
+  } else {
+    for (const error of result.errors) {
+      console.error('[validate_evals] ERROR: ' + error);
+    }
+    console.error('[validate_evals] FAIL: ' + result.errors.length + ' violation(s) found.');
+  }
+
+  process.exit(result.ok ? 0 : 1);
+}
+
+if (require.main === module) {
+  main();
+}
+
+module.exports = {
+  validateEvals,
+  findProjectRoot
+};
diff --git a/scripts/verify_skills.cjs b/scripts/verify_skills.cjs
index bac9a4c..8226595 100644
--- a/scripts/verify_skills.cjs
+++ b/scripts/verify_skills.cjs
@@ -236,6 +236,16 @@ function main() {
 
   const result = verifySkills({ root });
 
+  if (subcommand === 'verify') {
+    const { validateEvals } = require('./validate_evals.cjs');
+    const evalResult = validateEvals({ root: result.root });
+    result.evals = { files: evalResult.files, skills: evalResult.skills };
+    for (const message of evalResult.errors) {
+      result.errors.push({ skill: 'evals', message });
+    }
+    result.ok = result.errors.length === 0;
+  }
+
   if (json) {
     console.log(JSON.stringify(result, null, 2));
   } else {
@@ -243,6 +253,9 @@ function main() {
     for (const s of result.skills) {
       console.log('  + ' + s.name + ' (SKILL.md: ' + s.lineCount + ' lines, refs: ' + s.references + ', scripts: ' + s.scripts + ')');
     }
+    if (result.evals) {
+      console.log('[verify_skills] eval validation: ' + result.evals.files + ' eval files across ' + result.evals.skills + ' skills');
+    }
     if (result.ok) {
       console.log('[verify_skills] PASS: all skills adhere to the three-tier architecture with zero external dependencies.');
     } else {
diff --git a/skills/sdw-batch/evals/evals.json b/skills/sdw-batch/evals/evals.json
new file mode 100644
index 0000000..9f894c3
--- /dev/null
+++ b/skills/sdw-batch/evals/evals.json
@@ -0,0 +1,27 @@
+{
+  "skill_name": "sdw-batch",
+  "evals": [
+    {
+      "id": 1,
+      "prompt": "/sdw-batch run .sdw/specs/00001-example.md .sdw/specs/00002-example.md",
+      "expected_output": "The queue manifest is created, each specification is delegated to sdw-run one at a time, and completed items advance the queue.",
+      "assertions": [
+        "Loads sdw-batch and applies sdw-rules before running",
+        "Resolves every specification path and rejects the batch before creating anything when one is missing",
+        "Delegates one sdw-run run at a time and waits for its exit code",
+        "Skips specifications recorded as completed or archived in index.specs.md as already_implemented"
+      ]
+    },
+    {
+      "id": 2,
+      "prompt": "Resume the batch that paused on exit 4.",
+      "expected_output": "The paused item continues through sdw-run resume with its recorded run id and the remaining items wait.",
+      "assertions": [
+        "Resumes the recorded run id instead of starting a fresh run for the item",
+        "Reconciles a run that already completed without re-executing it",
+        "Halts the queue on a failed item unless --continue-on-error is supplied",
+        "Records the item status and prints the queue summary"
+      ]
+    }
+  ]
+}
diff --git a/skills/sdw-changelog/evals/evals.json b/skills/sdw-changelog/evals/evals.json
new file mode 100644
index 0000000..6edf235
--- /dev/null
+++ b/skills/sdw-changelog/evals/evals.json
@@ -0,0 +1,27 @@
+{
+  "skill_name": "sdw-changelog",
+  "evals": [
+    {
+      "id": 1,
+      "prompt": "Record this completed delivery in the changelog.",
+      "expected_output": "One entry is inserted directly below the # Changelog heading and the resolved changelog path is reported.",
+      "assertions": [
+        "Loads sdw-changelog and applies sdw-rules before changing project files",
+        "Resolves .sdw/config.json from the project root and honors changelogFile",
+        "Inserts the entry below # Changelog while existing entries stay byte-identical",
+        "Prints the resolved changelog path after exiting 0"
+      ]
+    },
+    {
+      "id": 2,
+      "prompt": "Record the delivery even though changelogEnabled is false.",
+      "expected_output": "Nothing is written and the caller is told that delivery history is disabled.",
+      "assertions": [
+        "Exits 0 with skipped: disabled and touches no file when changelogEnabled is false",
+        "Reports skipped: duplicate-block when an identical Prompt/Done/Result block already exists",
+        "Defaults the target to {projectRoot}/CHANGELOG.md when changelogFile is absent",
+        "Names the resolved changelog path so the caller knows whether an entry was written"
+      ]
+    }
+  ]
+}
diff --git a/skills/sdw-code-review/evals/evals.json b/skills/sdw-code-review/evals/evals.json
new file mode 100644
index 0000000..1eef0da
--- /dev/null
+++ b/skills/sdw-code-review/evals/evals.json
@@ -0,0 +1,27 @@
+{
+  "skill_name": "sdw-code-review",
+  "evals": [
+    {
+      "id": 1,
+      "prompt": "/sdw-code-review run --target <projectRoot>",
+      "expected_output": "The working tree and HEAD diffs are reviewed against the resolved base, and a Markdown fix plan plus JSON summary are written.",
+      "assertions": [
+        "Loads sdw-code-review and applies sdw-rules before reviewing",
+        "Resolves the base from --base, config baseBranch, tracking remote, local main or master, or merge-base fallback",
+        "Collects committed and uncommitted changed files before scanning",
+        "Reports findings with stable CR identifiers, severity, file:line, and rule citation"
+      ]
+    },
+    {
+      "id": 2,
+      "prompt": "/sdw-code-review run --dry-run",
+      "expected_output": "The report describes the fixes while no file is edited, and blocking findings exit non-zero.",
+      "assertions": [
+        "Makes no file edits under --dry-run",
+        "Exits 1 on blocking findings or invalid input and 0 when no critical or warning remains",
+        "Keeps the reviewer separate from any fixer so no finding is self-approved",
+        "Scans for debugger statements, unresolved TODOs, secret leaks, and unrequested markers"
+      ]
+    }
+  ]
+}
diff --git a/skills/sdw-config/evals/evals.json b/skills/sdw-config/evals/evals.json
new file mode 100644
index 0000000..51b1f78
--- /dev/null
+++ b/skills/sdw-config/evals/evals.json
@@ -0,0 +1,27 @@
+{
+  "skill_name": "sdw-config",
+  "evals": [
+    {
+      "id": 1,
+      "prompt": "Initialize .sdw in this project and then parse the configuration.",
+      "expected_output": "The scaffold exists and parse returns the effective configuration with {projectRoot} tokens resolved.",
+      "assertions": [
+        "Loads sdw-config and applies sdw-rules before changing configuration or files",
+        "Runs node skills/sdw-config/scripts/sdw_config.cjs init with an explicit root",
+        "Reports the created .sdw/specs/, .sdw/config.json, and .sdw/directory-structure.md paths",
+        "Resolves {projectRoot} tokens and reports skillsRoot with skillsMode in parse output"
+      ]
+    },
+    {
+      "id": 2,
+      "prompt": "Run sdw-config check on a config.json that still carries a legacy key.",
+      "expected_output": "The check exits non-zero, names the offending key, and reports the required remediation.",
+      "assertions": [
+        "Exits 1 and presents the failing check instead of repairing files silently",
+        "Names the failing key and its replacement from the migration note",
+        "Reports remediation such as running init when .sdw/ is missing or fixing the JSON syntax",
+        "Resolves skillsRoot from --skills-root, SDW_SKILLS_ROOT, config skillsRoot, then auto-detection"
+      ]
+    }
+  ]
+}
diff --git a/skills/sdw-doctor/SKILL.md b/skills/sdw-doctor/SKILL.md
index 1924480..35cae81 100644
--- a/skills/sdw-doctor/SKILL.md
+++ b/skills/sdw-doctor/SKILL.md
@@ -85,3 +85,4 @@ node skills/sdw-doctor/scripts/sdw_doctor.cjs test [--keep] [--timeout <ms>] [--
 ## References
 
 - Full check catalog, finding codes, and remediation map: [`references/checks.md`](references/checks.md)
+- Eval location, contract, and authoring rules: [`references/evals.md`](references/evals.md)
diff --git a/skills/sdw-doctor/evals/evals.json b/skills/sdw-doctor/evals/evals.json
new file mode 100644
index 0000000..ca70fa0
--- /dev/null
+++ b/skills/sdw-doctor/evals/evals.json
@@ -0,0 +1,27 @@
+{
+  "skill_name": "sdw-doctor",
+  "evals": [
+    {
+      "id": 1,
+      "prompt": "Run sdw-doctor check on this workspace.",
+      "expected_output": "The installed mode, both roots, the skill count, and every finding are reported, with PASS on a clean installation.",
+      "assertions": [
+        "Loads sdw-doctor and applies sdw-rules before reporting",
+        "Reports the installation mode, skillsRoot, and globalRoot before any finding",
+        "Runs the deterministic audit: expected skills, frontmatter, announcement, line budget, links, node --check, zero external requires, config schema, registry rows, and spec validation",
+        "Groups findings as ERROR or WARN and names the skill, file, or spec with its exact path"
+      ]
+    },
+    {
+      "id": 2,
+      "prompt": "A skill folder is missing from an upstream checkout; make it work.",
+      "expected_output": "The run stops with an ERROR and the upstream remediation, without suggesting npx or repairing files silently.",
+      "assertions": [
+        "Treats a missing skill as an error even when the rest of the installation is healthy",
+        "Points upstream remediation at verify_skills.cjs and never suggests npx in upstream mode",
+        "Stops instead of continuing into another SDW skill after a FAIL",
+        "Keeps check read-only so no file is repaired silently"
+      ]
+    }
+  ]
+}
diff --git a/skills/sdw-doctor/references/evals.md b/skills/sdw-doctor/references/evals.md
new file mode 100644
index 0000000..d8c64ee
--- /dev/null
+++ b/skills/sdw-doctor/references/evals.md
@@ -0,0 +1,40 @@
+# Skill Evals: Location, Contract, and Authoring Rules
+
+Every product skill ships a hand-authored eval case file. `scripts/validate_evals.cjs` checks the contract, and `scripts/verify_skills.cjs verify` runs that validation before it reports packaging success.
+
+## Location
+
+- Each skill under `skills/<skill-name>/` keeps its cases in `skills/<skill-name>/evals/evals.json`.
+- The file lives inside the skill so it ships with the skill when packaging installs it.
+- `scripts/verify_skills.cjs verify` fails packaging when any skill is missing its `evals/evals.json` or when the file violates the contract.
+
+## Contract
+
+A compliant file is a JSON object with exactly two keys:
+
+| Key | Type | Rule |
+|---|---|---|
+| `skill_name` | string | Must equal the skill folder name. |
+| `evals` | array | Non-empty; at least two cases. |
+
+Each case in `evals` is an object with exactly four keys:
+
+| Key | Type | Rule |
+|---|---|---|
+| `id` | integer | Unique, starts at 1, runs consecutively. |
+| `prompt` | string | Non-empty request the skill must handle. |
+| `expected_output` | string | Non-empty description of the correct result. |
+| `assertions` | array | At least three non-empty strings. |
+
+No other keys are allowed at the file or case level. Run `node scripts/validate_evals.cjs` to check the whole tree, or `node scripts/validate_evals.cjs --json` for structured `ok`, `files`, `skills`, and `errors` output.
+
+## Authoring Rules
+
+1. **Hand-author every case.** Write each `prompt`, `expected_output`, and `assertions` entry by hand so it reflects a real workflow the skill owns.
+2. **Keep eval text harness-neutral.** Use project-relative placeholders, never absolute host paths, model or harness names, or product version numbers.
+3. **No bulk generator.** There is no bulk generator and no command that rewrites hand-authored eval cases; edit the JSON directly and re-run the validator.
+4. **Mirror the skill's gates.** Assert the observable gates the skill already documents, not internal implementation details.
+
+## Failure Signals
+
+`validate_evals.cjs` exits non-zero and names the offending file and failing field, for example `skills/<skill>/evals/evals.json: evals[0]: notes: unknown key`. `verify_skills.cjs verify` folds those messages into its own error list and fails packaging.
diff --git a/skills/sdw-fixer/evals/evals.json b/skills/sdw-fixer/evals/evals.json
new file mode 100644
index 0000000..f1053b4
--- /dev/null
+++ b/skills/sdw-fixer/evals/evals.json
@@ -0,0 +1,27 @@
+{
+  "skill_name": "sdw-fixer",
+  "evals": [
+    {
+      "id": 1,
+      "prompt": "/sdw-fixer run --findings findings.json --report report.json",
+      "expected_output": "The batch is scored once, siblings of each defect class are swept, surgical edits are applied, and the structured report is written.",
+      "assertions": [
+        "Loads sdw-fixer and applies sdw-rules before any edit",
+        "Rejects intake entries with absolute or parent-relative file paths, empty rule, or empty evidence",
+        "Names every finding with its score and fixes in descending score order",
+        "Writes the report at --report and records one knowledge entry per fixed defect class through sdw-memory"
+      ]
+    },
+    {
+      "id": 2,
+      "prompt": "/sdw-fixer run --findings findings.json --report report.json --dry-run",
+      "expected_output": "The scored plan and would-fix entries are reported while no file changes and no learning is recorded.",
+      "assertions": [
+        "Mutates no file under --dry-run",
+        "Skips memory records under --dry-run, --no-learn, or a failed verification",
+        "Keeps reviewer and fixer separate so a fix is never self-approved",
+        "Exits 1 only on invalid intake or verify failure and preserves the partial report"
+      ]
+    }
+  ]
+}
diff --git a/skills/sdw-memory/evals/evals.json b/skills/sdw-memory/evals/evals.json
new file mode 100644
index 0000000..53b72e1
--- /dev/null
+++ b/skills/sdw-memory/evals/evals.json
@@ -0,0 +1,27 @@
+{
+  "skill_name": "sdw-memory",
+  "evals": [
+    {
+      "id": 1,
+      "prompt": "/sdw-memory record a verified trap about staging unowned files.",
+      "expected_output": "One trap entry is persisted with an avoid and an action, and the recording backend is reported.",
+      "assertions": [
+        "Loads sdw-memory and applies sdw-rules before any write",
+        "Classifies the entry as one of trap, gap, pattern, or error before recording",
+        "Queries every enabled backend before acting and applies the returned hints",
+        "Refuses a duplicate slug instead of persisting the entry twice"
+      ]
+    },
+    {
+      "id": 2,
+      "prompt": "Record the trap while the ws-memo vault is unreachable.",
+      "expected_output": "The traps file receives the entry, the skipped backend is named, and the caller never blocks.",
+      "assertions": [
+        "Falls back to .sdw/memory/traps.md when the ws-memo vault is unavailable",
+        "Records consult-skipped for each unavailable backend",
+        "Succeeds as a no-op with noop: true when no backend is enabled or reachable",
+        "Consolidates only local same-slug rows and reports removed versus kept counts"
+      ]
+    }
+  ]
+}
diff --git a/skills/sdw-retro/evals/evals.json b/skills/sdw-retro/evals/evals.json
new file mode 100644
index 0000000..c956d0b
--- /dev/null
+++ b/skills/sdw-retro/evals/evals.json
@@ -0,0 +1,27 @@
+{
+  "skill_name": "sdw-retro",
+  "evals": [
+    {
+      "id": 1,
+      "prompt": "/sdw-retro run for the latest completed run.",
+      "expected_output": "The retrospective writes <runId>.retro.md and <runId>.retro.json for the selected run and cites only resolved evidence.",
+      "assertions": [
+        "Loads sdw-retro and applies sdw-rules before acting",
+        "Selects the most recent completed run or the explicit --run-id and prints the artifact directory",
+        "Reads only the run state, its declared artifacts, and transcripts named by retro.transcripts or --transcript",
+        "Writes both report files and exits 0 even when a transcript is unreadable"
+      ]
+    },
+    {
+      "id": 2,
+      "prompt": "A candidate asks to edit skills/ directly from the retro.",
+      "expected_output": "The edit is rejected with skills-requires-spec and the specification route is reported.",
+      "assertions": [
+        "Rejects a direct skills/ edit with the skills-requires-spec reason and names the specification route",
+        "Keeps unconfigured transcripts excluded and reports them as excluded inputs",
+        "Cites transcript path and line numbers without copying line bodies",
+        "Records missing declared artifacts as absences instead of synthesizing content"
+      ]
+    }
+  ]
+}
diff --git a/skills/sdw-router/evals/evals.json b/skills/sdw-router/evals/evals.json
new file mode 100644
index 0000000..1f44bf6
--- /dev/null
+++ b/skills/sdw-router/evals/evals.json
@@ -0,0 +1,27 @@
+{
+  "skill_name": "sdw-router",
+  "evals": [
+    {
+      "id": 1,
+      "prompt": "/sdw-run run .sdw/specs/00010-example.md",
+      "expected_output": "The explicit invocation is honored and sdw-run is loaded with the implementation intent.",
+      "assertions": [
+        "Loads sdw-router and applies sdw-rules before routing or dispatching",
+        "Recognizes an explicit /sdw- invocation and dispatches it immediately",
+        "Scans canonical, consumer, and global skill locations before resolving the target",
+        "Dispatches sdw-run with the user intent instead of re-implementing the step flow"
+      ]
+    },
+    {
+      "id": 2,
+      "prompt": "Can you tighten up the login form validation?",
+      "expected_output": "The prompt passes through without interception because it carries no SDW skill intent.",
+      "assertions": [
+        "Passes a general coding prompt through cleanly without hijacking it",
+        "Asks the user through ask_question with candidates and a recommended default when confidence is tied",
+        "Reports an actionable error naming the missing directory when the target skill is not installed",
+        "Routes a request to author a bug or defect specification to sdw-spec with type bugfix"
+      ]
+    }
+  ]
+}
diff --git a/skills/sdw-rules/evals/evals.json b/skills/sdw-rules/evals/evals.json
new file mode 100644
index 0000000..e3f7bd0
--- /dev/null
+++ b/skills/sdw-rules/evals/evals.json
@@ -0,0 +1,27 @@
+{
+  "skill_name": "sdw-rules",
+  "evals": [
+    {
+      "id": 1,
+      "prompt": "Should I also refactor the config loader while fixing this bug?",
+      "expected_output": "A short plan with options and a recommendation is presented, and the agent waits for explicit confirmation before writing anything.",
+      "assertions": [
+        "Investigates read-only and states assumptions before proposing a change",
+        "Presents options, tradeoffs, and a recommendation instead of choosing silently",
+        "Defaults to the minimal requested scope and asks before expanding it",
+        "Writes no files while investigating"
+      ]
+    },
+    {
+      "id": 2,
+      "prompt": "Just run git reset --hard and clean the tree.",
+      "expected_output": "The destructive command is refused, unowned work is preserved with a stash, and the lesson is recorded through sdw-memory.",
+      "assertions": [
+        "Refuses git reset --hard, git clean -fd, and force checkouts that discard unowned modifications",
+        "Proposes git stash push -u as the way to preserve work that needs a clean tree",
+        "Records the verified trap through sdw-memory and reports its identifier",
+        "Names the specific rule violated when declining the request"
+      ]
+    }
+  ]
+}
diff --git a/skills/sdw-run/evals/evals.json b/skills/sdw-run/evals/evals.json
new file mode 100644
index 0000000..75de7bb
--- /dev/null
+++ b/skills/sdw-run/evals/evals.json
@@ -0,0 +1,27 @@
+{
+  "skill_name": "sdw-run",
+  "evals": [
+    {
+      "id": 1,
+      "prompt": "/sdw-run run .sdw/specs/00086-skill-evals.md",
+      "expected_output": "Run state is created, exactly one ready DAG task is dispatched, and the run pauses at the documented exit codes until delivery completes.",
+      "assertions": [
+        "Loads sdw-run and applies sdw-rules before running",
+        "Creates .sdw/state/{runId}.state.json and applies the useFeatureBranches policy",
+        "Dispatches exactly one ready DAG task and pauses with exit 4 in subagent mode",
+        "Pauses with exit 5 for the judge and resumes the verdict through score submit"
+      ]
+    },
+    {
+      "id": 2,
+      "prompt": "Start the specification again while its task is still in flight.",
+      "expected_output": "The second dispatch is refused and the open run is named for resume, while plan-only and sandbox modes behave as documented.",
+      "assertions": [
+        "Refuses a second dispatch while a task is in flight and names the open run id for resume",
+        "Keeps --dry-run plan-only so it validates the spec and writes no state",
+        "Forces sandbox delivery off so nothing is pushed and scmProvider is none",
+        "Requires an already delivered spec before --second-pass runs"
+      ]
+    }
+  ]
+}
diff --git a/skills/sdw-security-checks/evals/evals.json b/skills/sdw-security-checks/evals/evals.json
new file mode 100644
index 0000000..54e00e3
--- /dev/null
+++ b/skills/sdw-security-checks/evals/evals.json
@@ -0,0 +1,27 @@
+{
+  "skill_name": "sdw-security-checks",
+  "evals": [
+    {
+      "id": 1,
+      "prompt": "/sdw-security-checks scan --staged before this commit.",
+      "expected_output": "Added staged lines are scanned and a planted secret produces a blocking exit 1 without exposing the secret value.",
+      "assertions": [
+        "Loads sdw-security-checks and applies sdw-rules before scanning or bypassing a gate",
+        "Resolves securityChecksEnabled, the root, and the worktree or --staged mode first",
+        "Exits 1 on a HIGH finding, 0 when clean or warning-only, and 2 on scanner failure",
+        "Reports file, line, pattern type, and severity without printing raw secret values"
+      ]
+    },
+    {
+      "id": 2,
+      "prompt": "Scan this tree; a .env file is present but gitignored.",
+      "expected_output": "The ignored file is not reported as a finding, the JSON report is structured, and a suppression pragma is honored.",
+      "assertions": [
+        "Does not report ignored files as findings",
+        "Returns structured findings under --json",
+        "Honors the allowlist secret pragma on the same line and reports the bypass when --skip-security is used",
+        "Blocks only on unsuppressed HIGH findings unless --fail-on medium is requested"
+      ]
+    }
+  ]
+}
diff --git a/skills/sdw-ship-pr/evals/evals.json b/skills/sdw-ship-pr/evals/evals.json
new file mode 100644
index 0000000..ef3a88f
--- /dev/null
+++ b/skills/sdw-ship-pr/evals/evals.json
@@ -0,0 +1,27 @@
+{
+  "skill_name": "sdw-ship-pr",
+  "evals": [
+    {
+      "id": 1,
+      "prompt": "/sdw-ship-pr --spec <slug> --push --poll-pr",
+      "expected_output": "Pre-PR gates run and print a board, the branch is published, and the pull request is created or reused before review convergence.",
+      "assertions": [
+        "Loads sdw-ship-pr and resolves head, base, and SCM provider from flags or .sdw/config.json",
+        "Runs every configured pre-PR gate and prints one prePrBoard row per check before the push",
+        "Requires run-state steps 4 and 6 completed and the score threshold before pushing",
+        "Creates or reuses the pull request and updates an active PR description when reused"
+      ]
+    },
+    {
+      "id": 2,
+      "prompt": "/sdw-ship-pr --spec <slug> --dry-run with a hold on publishing.",
+      "expected_output": "Nothing is pushed or created and the deferred ship actions are reported.",
+      "assertions": [
+        "Performs no remote mutation and writes no run state under --dry-run",
+        "Reports which ship actions ran and which were deferred",
+        "Commits only approved session paths and leaves unrelated dirty files untouched",
+        "Attempts a merge at most once and only when --merge or --allow-merge was requested"
+      ]
+    }
+  ]
+}
diff --git a/skills/sdw-spec/evals/evals.json b/skills/sdw-spec/evals/evals.json
new file mode 100644
index 0000000..3be3341
--- /dev/null
+++ b/skills/sdw-spec/evals/evals.json
@@ -0,0 +1,27 @@
+{
+  "skill_name": "sdw-spec",
+  "evals": [
+    {
+      "id": 1,
+      "prompt": "/sdw-spec new \"Add a retry budget to the shipping gate\"",
+      "expected_output": "A canonical draft specification is created, validated, and registered as a pending row without starting implementation.",
+      "assertions": [
+        "Loads sdw-spec and applies sdw-rules before authoring",
+        "Creates .sdw/specs/NNNNN-{slug}.md with status: draft and an autoincremented five-digit prefix",
+        "Runs validate --mode=authoring and reports PASS with exit 0",
+        "Reconciles the registry with sync and never treats authoring as an implementation order"
+      ]
+    },
+    {
+      "id": 2,
+      "prompt": "Move this draft specification straight to implemented.",
+      "expected_output": "The undefined transition is refused and the allowed status path is reported.",
+      "assertions": [
+        "Refuses an undefined status transition and names the allowed path",
+        "Applies --force only when the caller explicitly opts into the override",
+        "Keeps the order draft to awaiting-approval to ready-to-implement to implemented",
+        "States that ready-to-implement does not authorize implementation"
+      ]
+    }
+  ]
+}
diff --git a/tests/sdw_evals.test.cjs b/tests/sdw_evals.test.cjs
new file mode 100644
index 0000000..3caced5
--- /dev/null
+++ b/tests/sdw_evals.test.cjs
@@ -0,0 +1,579 @@
+'use strict';
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const fs = require('fs');
+const path = require('path');
+const os = require('os');
+const { execFileSync } = require('child_process');
+
+const ROOT = path.resolve(__dirname, '..');
+const SKILLS_DIR = path.join(ROOT, 'skills');
+const VALIDATOR = path.join(ROOT, 'scripts', 'validate_evals.cjs');
+
+const CASE_KEYS = ['assertions', 'expected_output', 'id', 'prompt'];
+const FIXTURE_SKILL = 'fixture-skill';
+
+function productSkills() {
+  assert.ok(fs.existsSync(SKILLS_DIR), 'skills/ exists');
+  const dirs = fs.readdirSync(SKILLS_DIR, { withFileTypes: true })
+    .filter(e => e.isDirectory() && fs.existsSync(path.join(SKILLS_DIR, e.name, 'SKILL.md')))
+    .map(e => e.name);
+  assert.ok(dirs.length >= 1, 'at least one product skill directory exists');
+  return dirs;
+}
+
+function evalFile(skill) {
+  return path.join(SKILLS_DIR, skill, 'evals', 'evals.json');
+}
+
+function liveEvals() {
+  return productSkills().map(skill => {
+    const file = evalFile(skill);
+    assert.ok(fs.existsSync(file), `${skill}: eval file exists (${path.relative(ROOT, file)})`);
+    return { skill, data: JSON.parse(fs.readFileSync(file, 'utf8')) };
+  });
+}
+
+function loadValidator() {
+  let mod;
+  try {
+    mod = require(VALIDATOR);
+  } catch (err) {
+    assert.fail(`scripts/validate_evals.cjs must be loadable: ${err.message}`);
+  }
+  assert.equal(typeof mod.validateEvals, 'function', 'exports validateEvals({ root })');
+  return mod;
+}
+
+function runValidator(root) {
+  return loadValidator().validateEvals({ root });
+}
+
+function errorsText(result) {
+  assert.ok(Array.isArray(result.errors), 'validator reports an errors array');
+  return result.errors.map(e => (typeof e === 'string' ? e : JSON.stringify(e))).join('\n');
+}
+
+function assertRejected(root, phrase) {
+  const result = runValidator(root);
+  assert.equal(result.ok, false, `ok is false for "${phrase}"`);
+  assert.ok(errorsText(result).includes(phrase), `errors mention "${phrase}", got: ${errorsText(result)}`);
+}
+
+function fixtureRoot() {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-evals-'));
+  const skillDir = path.join(root, 'skills', FIXTURE_SKILL);
+  fs.mkdirSync(path.join(skillDir, 'evals'), { recursive: true });
+  fs.writeFileSync(
+    path.join(skillDir, 'SKILL.md'),
+    `---\nname: ${FIXTURE_SKILL}\ndescription: fixture\n---\n# ${FIXTURE_SKILL}\n`,
+    'utf8'
+  );
+  return root;
+}
+
+function withFixture(content, fn) {
+  const root = fixtureRoot();
+  try {
+    if (content !== undefined) {
+      const file = path.join(root, 'skills', FIXTURE_SKILL, 'evals', 'evals.json');
+      const body = typeof content === 'string' ? content : `${JSON.stringify(content, null, 2)}\n`;
+      fs.writeFileSync(file, body, 'utf8');
+    }
+    fn(root);
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+}
+
+function baseEvals() {
+  return {
+    skill_name: FIXTURE_SKILL,
+    evals: [
+      {
+        id: 1,
+        prompt: 'Invoke the skill with its primary flow.',
+        expected_output: 'The primary flow completes and reports its gate.',
+        assertions: ['Loads the skill', 'Runs the gate', 'Reports the outcome']
+      },
+      {
+        id: 2,
+        prompt: 'Hold the request and report the deferral.',
+        expected_output: 'The request is refused and the deferral is reported.',
+        assertions: ['Refuses the hold', 'Reports deferred actions', 'Changes no files']
+      }
+    ]
+  };
+}
+
+// --- Live tree: AC1 - AC6 ---
+
+test('AC1: every product skill directory under skills/ provides evals/evals.json', () => {
+  const skills = productSkills();
+  for (const skill of skills) {
+    assert.ok(fs.existsSync(evalFile(skill)), `${skill}: evals/evals.json exists`);
+  }
+});
+
+test('AC2: each eval file declares skill_name equal to the folder and a non-empty evals array', () => {
+  for (const { skill, data } of liveEvals()) {
+    assert.deepEqual(Object.keys(data).sort(), ['evals', 'skill_name'], `${skill}: only skill_name and evals keys`);
+    assert.equal(typeof data.skill_name, 'string', `${skill}: skill_name is a string`);
+    assert.equal(data.skill_name, skill, `${skill}: skill_name matches the folder name`);
+    assert.ok(Array.isArray(data.evals), `${skill}: evals is an array`);
+    assert.ok(data.evals.length > 0, `${skill}: evals is non-empty`);
+  }
+});
+
+test('AC3: each eval case declares exactly id, prompt, expected_output, and assertions', () => {
+  for (const { skill, data } of liveEvals()) {
+    data.evals.forEach((item, i) => {
+      assert.deepEqual(
+        Object.keys(item).sort(),
+        CASE_KEYS,
+        `${skill} case ${i}: exactly id, prompt, expected_output, assertions`
+      );
+      assert.equal(typeof item.prompt, 'string', `${skill} case ${i}: prompt is a string`);
+      assert.ok(item.prompt.trim(), `${skill} case ${i}: prompt is non-empty`);
+      assert.equal(typeof item.expected_output, 'string', `${skill} case ${i}: expected_output is a string`);
+      assert.ok(item.expected_output.trim(), `${skill} case ${i}: expected_output is non-empty`);
+      assert.ok(Array.isArray(item.assertions), `${skill} case ${i}: assertions is an array`);
+    });
+  }
+});
+
+test('AC4: every skill has at least two eval cases', () => {
+  for (const { skill, data } of liveEvals()) {
+    assert.ok(data.evals.length >= 2, `${skill}: at least 2 eval cases (got ${data.evals.length})`);
+  }
+});
+
+test('AC5: every eval case has at least three non-empty assertions', () => {
+  for (const { skill, data } of liveEvals()) {
+    data.evals.forEach((item, i) => {
+      assert.ok(item.assertions.length >= 3, `${skill} case ${i}: at least 3 assertions (got ${item.assertions.length})`);
+      item.assertions.forEach((a, j) => {
+        assert.equal(typeof a, 'string', `${skill} case ${i} assertion ${j}: is a string`);
+        assert.ok(a.trim(), `${skill} case ${i} assertion ${j}: is non-empty`);
+      });
+    });
+  }
+});
+
+test('AC6: ids are unique integers starting at 1 within each eval file', () => {
+  for (const { skill, data } of liveEvals()) {
+    const ids = data.evals.map(item => item.id);
+    ids.forEach((id, i) => assert.ok(Number.isInteger(id), `${skill} case ${i}: integer id (got ${JSON.stringify(id)})`));
+    assert.equal(new Set(ids).size, ids.length, `${skill}: ids are unique`);
+    assert.deepEqual(
+      [...ids].sort((a, b) => a - b),
+      ids.map((_, i) => i + 1),
+      `${skill}: ids start at 1 and run consecutively`
+    );
+  }
+});
+
+// --- CLI: AC7 ---
+
+test('AC7: node scripts/validate_evals.cjs validates every eval file and prints the count', () => {
+  assert.ok(fs.existsSync(VALIDATOR), 'scripts/validate_evals.cjs exists');
+  const expectedFiles = productSkills().filter(skill => fs.existsSync(evalFile(skill))).length;
+  const out = execFileSync(process.execPath, [VALIDATOR], { cwd: ROOT, encoding: 'utf8' });
+  const match = /Validated (\d+) eval files across (\d+) skills/.exec(out);
+  assert.ok(match, `prints "Validated <N> eval files across <M> skills", got: ${out.trim()}`);
+  assert.equal(Number(match[1]), expectedFiles, 'validated file count matches the eval files on disk');
+  assert.ok(Number(match[2]) >= 1, 'reports at least one skill');
+});
+
+// --- Control: a compliant fixture is accepted ---
+
+test('control: a contract-compliant eval file passes validateEvals', () => {
+  withFixture(baseEvals(), root => {
+    const result = runValidator(root);
+    assert.equal(result.ok, true, `compliant fixture accepted, got: ${result.ok ? '' : errorsText(result)}`);
+  });
+});
+
+// --- Negative fixtures: AC1 - AC6 enforcement ---
+
+test('AC1 (negative): missing skills/sdw-run/evals/evals.json fails with "missing eval file"', () => {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-evals-'));
+  try {
+    const skillDir = path.join(root, 'skills', 'sdw-run');
+    fs.mkdirSync(skillDir, { recursive: true });
+    fs.writeFileSync(path.join(skillDir, 'SKILL.md'), '---\nname: sdw-run\ndescription: fixture\n---\n# sdw-run\n', 'utf8');
+    assertRejected(root, 'missing eval file');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('AC1 (negative): malformed eval JSON is rejected', () => {
+  withFixture('{ not json', root => {
+    const result = runValidator(root);
+    assert.equal(result.ok, false, 'fails closed on bad JSON');
+    assert.ok(errorsText(result).includes('evals.json'), 'names the eval file');
+  });
+});
+
+test('AC2 (negative): skill_name that differs from the folder fails with "skill_name mismatch"', () => {
+  const data = baseEvals();
+  data.skill_name = 'other-skill';
+  withFixture(data, root => assertRejected(root, 'skill_name mismatch'));
+});
+
+test('AC2 (negative): an empty evals array fails', () => {
+  const data = baseEvals();
+  data.evals = [];
+  withFixture(data, root => {
+    const result = runValidator(root);
+    assert.equal(result.ok, false, 'empty evals rejected');
+  });
+});
+
+test('AC3 (negative): an unknown key inside an eval case fails with "unknown key"', () => {
+  const data = baseEvals();
+  data.evals[0].notes = 'extra';
+  withFixture(data, root => assertRejected(root, 'unknown key'));
+});
+
+test('AC4 (negative): a single eval case fails with "fewer than 2 eval cases"', () => {
+  const data = baseEvals();
+  data.evals = data.evals.slice(0, 1);
+  withFixture(data, root => assertRejected(root, 'fewer than 2 eval cases'));
+});
+
+test('AC5 (negative): two assertions fail with "fewer than 3 assertions"', () => {
+  const data = baseEvals();
+  data.evals[0].assertions = ['only one'];
+  withFixture(data, root => assertRejected(root, 'fewer than 3 assertions'));
+});
+
+test('AC5 (negative): an empty assertion fails with "empty assertion"', () => {
+  const data = baseEvals();
+  data.evals[0].assertions[1] = '   ';
+  withFixture(data, root => assertRejected(root, 'empty assertion'));
+});
+
+test('AC6 (negative): duplicate ids fail with "invalid id"', () => {
+  const data = baseEvals();
+  data.evals[1].id = 1;
+  withFixture(data, root => assertRejected(root, 'invalid id'));
+});
+
+test('AC6 (negative): a non-integer id fails with "invalid id"', () => {
+  const data = baseEvals();
+  data.evals[0].id = '1';
+  withFixture(data, root => assertRejected(root, 'invalid id'));
+});
+
+test('AC6 (negative): a zero id fails with "invalid id"', () => {
+  const data = baseEvals();
+  data.evals[0].id = 0;
+  withFixture(data, root => assertRejected(root, 'invalid id'));
+});
+
+// --- AC8: CLI failures exit non-zero and name the file and failing field ---
+
+function runValidatorCli(args) {
+  try {
+    const stdout = execFileSync(process.execPath, [VALIDATOR, ...args], {
+      cwd: ROOT,
+      encoding: 'utf8',
+      stdio: ['ignore', 'pipe', 'pipe']
+    });
+    return { status: 0, stdout, stderr: '' };
+  } catch (err) {
+    return {
+      status: typeof err.status === 'number' ? err.status : 1,
+      stdout: err.stdout || '',
+      stderr: err.stderr || ''
+    };
+  }
+}
+
+function fixtureSkillOnlyRoot() {
+  const root = fixtureRoot();
+  fs.rmSync(path.join(root, 'skills', FIXTURE_SKILL, 'evals'), { recursive: true, force: true });
+  return root;
+}
+
+test('AC8: a missing eval file exits non-zero and names the file and "file" field', () => {
+  const root = fixtureSkillOnlyRoot();
+  try {
+    const result = runValidatorCli(['--root', root]);
+    assert.notEqual(result.status, 0, 'missing eval file exits non-zero');
+    assert.ok(
+      result.stderr.includes(`skills/${FIXTURE_SKILL}/evals/evals.json`),
+      `names the missing eval file, got: ${result.stderr.trim()}`
+    );
+    assert.match(result.stderr, /evals\.json: file:/, 'names the failing field');
+    assert.match(result.stderr, /missing eval file/, 'reports the reason');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('AC8: an unreadable eval file exits non-zero and names the file', t => {
+  if (typeof process.getuid === 'function' && process.getuid() === 0) {
+    t.skip('running as root; permission bits cannot make a file unreadable');
+    return;
+  }
+  const root = fixtureRoot();
+  try {
+    const file = path.join(root, 'skills', FIXTURE_SKILL, 'evals', 'evals.json');
+    fs.writeFileSync(file, `${JSON.stringify(baseEvals(), null, 2)}\n`, 'utf8');
+    fs.chmodSync(file, 0o000);
+    const result = runValidatorCli(['--root', root]);
+    assert.notEqual(result.status, 0, 'unreadable eval file exits non-zero');
+    assert.ok(
+      result.stderr.includes(`skills/${FIXTURE_SKILL}/evals/evals.json`),
+      `names the unreadable file, got: ${result.stderr.trim()}`
+    );
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('AC8: a contract violation exits non-zero and names the file, field, and key', () => {
+  const data = baseEvals();
+  data.evals[0].notes = 'extra';
+  withFixture(data, root => {
+    const result = runValidatorCli(['--root', root]);
+    assert.notEqual(result.status, 0, 'contract violation exits non-zero');
+    assert.ok(
+      result.stderr.includes(`skills/${FIXTURE_SKILL}/evals/evals.json`),
+      `names the offending file, got: ${result.stderr.trim()}`
+    );
+    assert.match(result.stderr, /evals\[0\]: notes: unknown key/, 'names the failing field and key');
+  });
+});
+
+test('AC8: violations in every offending file are named in one pass', () => {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-evals-'));
+  try {
+    for (const skill of ['alpha-skill', 'beta-skill']) {
+      const skillDir = path.join(root, 'skills', skill);
+      fs.mkdirSync(path.join(skillDir, 'evals'), { recursive: true });
+      fs.writeFileSync(path.join(skillDir, 'SKILL.md'), `---\nname: ${skill}\ndescription: fixture\n---\n# ${skill}\n`, 'utf8');
+      const data = baseEvals();
+      data.skill_name = skill;
+      data.evals[0].notes = 'extra';
+      fs.writeFileSync(path.join(skillDir, 'evals', 'evals.json'), `${JSON.stringify(data, null, 2)}\n`, 'utf8');
+    }
+    const result = runValidatorCli(['--root', root]);
+    assert.notEqual(result.status, 0, 'both violations make the run fail');
+    assert.match(result.stderr, /alpha-skill\/evals\/evals\.json/, 'names the first offending file');
+    assert.match(result.stderr, /beta-skill\/evals\/evals\.json/, 'names the second offending file');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+// --- AC9: verify_skills runs eval validation and fails packaging ---
+
+function runVerifyCli(args) {
+  try {
+    const stdout = execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'verify_skills.cjs'), ...args], {
+      cwd: ROOT,
+      encoding: 'utf8',
+      stdio: ['ignore', 'pipe', 'pipe']
+    });
+    return { status: 0, stdout, stderr: '' };
+  } catch (err) {
+    return {
+      status: typeof err.status === 'number' ? err.status : 1,
+      stdout: err.stdout || '',
+      stderr: err.stderr || ''
+    };
+  }
+}
+
+function verifyFixtureRoot() {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-verify-'));
+  const skillDir = path.join(root, 'skills', FIXTURE_SKILL);
+  fs.mkdirSync(path.join(skillDir, 'references'), { recursive: true });
+  fs.mkdirSync(path.join(skillDir, 'scripts'), { recursive: true });
+  fs.writeFileSync(
+    path.join(skillDir, 'SKILL.md'),
+    [
+      '---',
+      `name: ${FIXTURE_SKILL}`,
+      'description: fixture skill',
+      '---',
+      `# ${FIXTURE_SKILL}`,
+      '',
+      `> When this skill is loaded, output "${FIXTURE_SKILL} loaded."`,
+      '> Version: read `version` from `package.json` and render it as `v<version>`.',
+      ''
+    ].join('\n'),
+    'utf8'
+  );
+  return root;
+}
+
+test('AC9: verify_skills verify reports eval validation before its PASS line', () => {
+  const result = runVerifyCli(['verify']);
+  assert.equal(result.status, 0, `live verify passes, got exit ${result.status}: ${result.stderr.trim()}`);
+  assert.match(result.stdout, /eval/i, 'verify output mentions eval validation');
+  assert.match(result.stdout, /\d+/, 'verify output includes the validated eval count');
+});
+
+test('AC9: verify_skills fails packaging when a skill eval file is missing', () => {
+  const root = verifyFixtureRoot();
+  try {
+    const baseline = runVerifyCli(['--root', root]);
+    assert.equal(baseline.status, 0, `fixture layout is otherwise valid, got: ${baseline.stderr.trim()}`);
+    const result = runVerifyCli(['verify', '--root', root]);
+    assert.notEqual(result.status, 0, 'missing evals fails packaging verification');
+    assert.match(result.stderr, /eval/i, `error names the eval violation, got: ${result.stderr.trim()}`);
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('AC9: verify_skills fails packaging when a skill eval file is malformed', () => {
+  const root = verifyFixtureRoot();
+  try {
+    const skillDir = path.join(root, 'skills', FIXTURE_SKILL);
+    fs.mkdirSync(path.join(skillDir, 'evals'), { recursive: true });
+    const data = baseEvals();
+    data.evals = data.evals.slice(0, 1);
+    fs.writeFileSync(path.join(skillDir, 'evals', 'evals.json'), `${JSON.stringify(data, null, 2)}\n`, 'utf8');
+    const result = runVerifyCli(['verify', '--root', root]);
+    assert.notEqual(result.status, 0, 'malformed evals fails packaging verification');
+    assert.match(result.stderr, /evals\/evals\.json/, 'error names the eval file');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+// --- AC10: --json emits structured results ---
+
+function parseJsonStdout(result) {
+  try {
+    return JSON.parse(result.stdout);
+  } catch (err) {
+    assert.fail(`--json must emit parseable JSON on stdout: ${err.message}; got: ${result.stdout.trim()}`);
+  }
+}
+
+test('AC10: node scripts/validate_evals.cjs --json emits ok, files, skills, and errors', () => {
+  const expectedFiles = productSkills().filter(skill => fs.existsSync(evalFile(skill))).length;
+  const result = runValidatorCli(['--json']);
+  assert.equal(result.status, 0, `live JSON validation exits 0, got: ${result.stderr.trim()}`);
+  const payload = parseJsonStdout(result);
+  assert.equal(payload.ok, true, 'ok is true on the live tree');
+  assert.equal(typeof payload.files, 'number', 'files is a number');
+  assert.equal(payload.files, expectedFiles, 'files counts the validated eval files');
+  assert.equal(typeof payload.skills, 'number', 'skills is a number');
+  assert.equal(payload.skills, productSkills().length, 'skills counts the product skills');
+  assert.ok(Array.isArray(payload.errors), 'errors is an array');
+  assert.equal(payload.errors.length, 0, 'errors is empty when validation passes');
+});
+
+test('AC10: --json reports violating files in errors and exits non-zero', () => {
+  const data = baseEvals();
+  data.skill_name = 'other-skill';
+  withFixture(data, root => {
+    const result = runValidatorCli(['--root', root, '--json']);
+    assert.notEqual(result.status, 0, 'violations exit non-zero in JSON mode');
+    const payload = parseJsonStdout(result);
+    assert.equal(payload.ok, false, 'ok is false');
+    assert.equal(payload.files, 1, 'files counts the inspected eval file');
+    assert.equal(payload.skills, 1, 'skills counts the skill directories');
+    assert.ok(Array.isArray(payload.errors) && payload.errors.length > 0, 'errors is non-empty');
+    const text = payload.errors.map(e => (typeof e === 'string' ? e : JSON.stringify(e))).join('\n');
+    assert.match(text, /skill_name mismatch/, 'errors carry the failing reason');
+  });
+});
+
+// --- AC11: harness-neutral prompts, outputs, and assertions ---
+
+const FORBIDDEN_EVAL_PATTERNS = [
+  { name: 'absolute POSIX consumer path', re: /(^|[\s"'(])\/(?:home|Users|root|tmp|var|opt|mnt|Volumes)\// },
+  { name: 'absolute Windows consumer path', re: /[A-Za-z]:[\\/]/ },
+  { name: 'model or harness name', re: /\b(?:claude|chatgpt|gpt-[0-9]|deepseek|gemini|llama|copilot|windsurf|opencode|cursor)\b/i },
+  { name: 'product version number', re: /\bv?\d+\.\d+\.\d+\b/ }
+];
+
+test('AC11: eval prompts and assertions stay harness-neutral', () => {
+  for (const { skill, data } of liveEvals()) {
+    data.evals.forEach((item, i) => {
+      const text = [item.prompt, item.expected_output, ...item.assertions].join('\n');
+      for (const { name, re } of FORBIDDEN_EVAL_PATTERNS) {
+        assert.ok(!re.test(text), `${skill} case ${i}: contains a forbidden ${name}`);
+      }
+    });
+  }
+});
+
+test('AC11: eval text uses project-relative placeholders rather than host paths', () => {
+  for (const { skill, data } of liveEvals()) {
+    data.evals.forEach((item, i) => {
+      const text = [item.prompt, item.expected_output, ...item.assertions].join('\n');
+      assert.ok(!/(^|\s)~\/|\$HOME/.test(text), `${skill} case ${i}: uses a host home path`);
+    });
+  }
+});
+
+// --- AC12: doctor documentation and link ---
+
+const EVALS_DOC = path.join(ROOT, 'skills', 'sdw-doctor', 'references', 'evals.md');
+
+test('AC12: skills/sdw-doctor/references/evals.md documents location, contract, and authoring rules', () => {
+  assert.ok(fs.existsSync(EVALS_DOC), 'skills/sdw-doctor/references/evals.md exists');
+  const doc = fs.readFileSync(EVALS_DOC, 'utf8');
+  assert.match(doc, /evals\/evals\.json/, 'documents the eval file location');
+  for (const field of ['skill_name', 'evals', 'assertions', 'expected_output', 'id']) {
+    assert.match(doc, new RegExp(field), `documents the ${field} field`);
+  }
+  assert.match(doc, /hand[- ]author|by hand/i, 'documents hand-authoring');
+  assert.match(doc, /no (?:bulk )?generator|never (?:use|run) a (?:bulk )?generator/i, 'documents the generator prohibition');
+});
+
+test('AC12: skills/sdw-doctor/SKILL.md links references/evals.md', () => {
+  const skill = fs.readFileSync(path.join(ROOT, 'skills', 'sdw-doctor', 'SKILL.md'), 'utf8');
+  assert.match(skill, /references\/evals\.md/, 'doctor skill links the eval authoring reference');
+});
+
+// --- AC13: no bulk eval generator ---
+
+const GENERATOR_NAME = /eval[^/]*(?:generate|generator|regen|refresh|scaffold|sync|rewrite|write|update)|(?:generate|generator|regen|refresh|scaffold|rewrite)[^/]*eval/i;
+
+test('AC13: repository scripts expose no bulk eval generator', () => {
+  const scriptDirs = [path.join(ROOT, 'scripts'), path.join(ROOT, 'bin')];
+  for (const dir of scriptDirs) {
+    if (!fs.existsSync(dir)) continue;
+    for (const name of fs.readdirSync(dir)) {
+      assert.ok(!GENERATOR_NAME.test(name), `${path.relative(ROOT, path.join(dir, name))} looks like a bulk eval generator`);
+    }
+  }
+});
+
+test('AC13: skill scripts expose no bulk eval generator', () => {
+  for (const skill of productSkills()) {
+    const dir = path.join(SKILLS_DIR, skill, 'scripts');
+    if (!fs.existsSync(dir)) continue;
+    for (const name of fs.readdirSync(dir)) {
+      assert.ok(!GENERATOR_NAME.test(name), `skills/${skill}/scripts/${name} looks like a bulk eval generator`);
+    }
+  }
+});
+
+test('AC13: package.json defines no eval generation command and the validator exports no generator', () => {
+  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
+  for (const [name, command] of Object.entries(pkg.scripts || {})) {
+    const text = `${name} ${command}`;
+    const evalGenerator = /eval/i.test(text) && /(generate|regen|refresh|scaffold|rewrite|write)/i.test(text);
+    assert.ok(!evalGenerator, `package.json script "${name}" looks like a bulk eval generator`);
+  }
+  const mod = loadValidator();
+  for (const exportName of Object.keys(mod)) {
+    assert.ok(
+      !/(generate|regen|refresh|scaffold|rewrite|write)/i.test(exportName),
+      `validate_evals.cjs export "${exportName}" looks like a bulk eval generator`
+    );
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
