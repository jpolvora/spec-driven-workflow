# Conformance judge — 00165-us-243-fix-sdw-config-publish-retro-can

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (4)
- AC1: The sdw-config system shall define `retro.candidateMode` (string enum `subagent|command|none`, default `none`), `retro.candidateModel` (string or null, default null), and `retro.candidateEffort` (string or null, enum `low|medium|high|null`, default null) in both `.sdw/config.schema.json` and `skills/sdw-config/references/config.schema.json`, keeping the two copies byte-identical.
- AC2: When `retro.candidateMode` is set in `.sdw/config.json`, the `sdw-config check` command shall pass with no schema-validation error naming that key.
- AC3: When `sdw-config sync` runs against a workspace config that lacks the three candidate keys, the system shall add them with their schema defaults while preserving every existing configured value.
- AC4: When the test suite runs on Node 22, the system shall pass `tests/sdw_config_defaults.test.cjs`, `tests/sdw_retro_autonomous_candidates.test.cjs`, and the full `npm test` suite.

## Code diff (4 file(s), 13343 byte(s))

### Touched files
- .sdw/config.schema.json
- skills/sdw-config/references/config.schema.json
- tests/sdw_config.test.cjs
- tests/sdw_config_defaults.test.cjs

```diff
diff --git a/.sdw/config.schema.json b/.sdw/config.schema.json
index 5f66292..a846ddf 100644
--- a/.sdw/config.schema.json
+++ b/.sdw/config.schema.json
@@ -140,6 +140,29 @@
           "default": "queue",
           "description": "sdw-batch policy for the retrospective candidates of a completed item: queue (create draft specs for critical/high candidates and append them to the batch queue), record (write .sdw/state/batch-{batchId}.followups.md and create nothing), or none (read no report). Follow-up items (followUpDepth 1) still record their candidate summary but never queue more specifications."
         },
+        "candidateMode": {
+          "type": "string",
+          "enum": [
+            "subagent",
+            "command",
+            "none"
+          ],
+          "default": "none"
+        },
+        "candidateModel": {
+          "type": ["string", "null"],
+          "default": null
+        },
+        "candidateEffort": {
+          "type": ["string", "null"],
+          "enum": [
+            "low",
+            "medium",
+            "high",
+            null
+          ],
+          "default": null
+        },
         "transcripts": {
           "type": "array",
           "items": {
diff --git a/skills/sdw-config/references/config.schema.json b/skills/sdw-config/references/config.schema.json
index 5f66292..a846ddf 100644
--- a/skills/sdw-config/references/config.schema.json
+++ b/skills/sdw-config/references/config.schema.json
@@ -140,6 +140,29 @@
           "default": "queue",
           "description": "sdw-batch policy for the retrospective candidates of a completed item: queue (create draft specs for critical/high candidates and append them to the batch queue), record (write .sdw/state/batch-{batchId}.followups.md and create nothing), or none (read no report). Follow-up items (followUpDepth 1) still record their candidate summary but never queue more specifications."
         },
+        "candidateMode": {
+          "type": "string",
+          "enum": [
+            "subagent",
+            "command",
+            "none"
+          ],
+          "default": "none"
+        },
+        "candidateModel": {
+          "type": ["string", "null"],
+          "default": null
+        },
+        "candidateEffort": {
+          "type": ["string", "null"],
+          "enum": [
+            "low",
+            "medium",
+            "high",
+            null
+          ],
+          "default": null
+        },
         "transcripts": {
           "type": "array",
           "items": {
diff --git a/tests/sdw_config.test.cjs b/tests/sdw_config.test.cjs
index 318b1f7..b4b1820 100644
--- a/tests/sdw_config.test.cjs
+++ b/tests/sdw_config.test.cjs
@@ -2306,6 +2306,103 @@ test('00155 AC5: zero runtime dependencies on Node 22 standard library only', ()
   }
 });
 
+// ---------------------------------------------------------------------------
+// 00165-us-243: publish retro.candidateMode / candidateModel / candidateEffort
+// in both shipped config.schema.json copies. The embedded DEFAULT_SCHEMA.retro
+// already declares them; both published copies omit them while declaring
+// additionalProperties:false. These tests discriminate that publishing defect
+// (absent keys in either copy) and a one-copy-only publish (byte drift).
+// ---------------------------------------------------------------------------
+
+const RETRO_CANDIDATE_SHAPES_00165 = {
+  candidateMode: { type: 'string', enum: ['subagent', 'command', 'none'], default: 'none' },
+  candidateModel: { type: ['string', 'null'], default: null },
+  candidateEffort: { type: ['string', 'null'], enum: ['low', 'medium', 'high', null], default: null }
+};
+
+test('00165 AC1: both published config.schema.json copies declare retro candidate keys exactly as DEFAULT_SCHEMA and stay byte-identical', () => {
+  const repoRoot = path.resolve(__dirname, '..');
+  const workspaceSchemaPath = path.join(repoRoot, '.sdw', 'config.schema.json');
+  const skillSchemaPath = path.join(repoRoot, 'skills', 'sdw-config', 'references', 'config.schema.json');
+  const workspaceBytes = fs.readFileSync(workspaceSchemaPath);
+  const skillBytes = fs.readFileSync(skillSchemaPath);
+
+  const schemaCopies = [
+    ['DEFAULT_SCHEMA', sdwConfig.DEFAULT_SCHEMA],
+    ['.sdw/config.schema.json', JSON.parse(workspaceBytes.toString('utf8'))],
+    ['skills/sdw-config/references/config.schema.json', JSON.parse(skillBytes.toString('utf8'))]
+  ];
+  for (const [label, schema] of schemaCopies) {
+    const retro = schema && schema.properties && schema.properties.retro;
+    const props = retro && retro.properties;
+    assert.ok(props, `${label} must declare properties.retro.properties`);
+    for (const [key, shape] of Object.entries(RETRO_CANDIDATE_SHAPES_00165)) {
+      assert.ok(props[key], `${label} must declare retro.${key} (both published copies omit it today)`);
+      assert.deepEqual(props[key].type, shape.type,
+        `${label}: retro.${key}.type must be exactly ${JSON.stringify(shape.type)}`);
+      if (Object.prototype.hasOwnProperty.call(shape, 'enum')) {
+        assert.deepEqual(props[key].enum, shape.enum,
+          `${label}: retro.${key}.enum must be exactly ${JSON.stringify(shape.enum)}`);
+      }
+      assert.deepEqual(props[key].default, shape.default,
+        `${label}: retro.${key}.default must be exactly ${JSON.stringify(shape.default)}`);
+    }
+  }
+
+  // A one-copy publish is a failure state: the two shipped copies must match byte for byte.
+  assert.ok(skillBytes.equals(workspaceBytes),
+    'skills/sdw-config/references/config.schema.json must stay byte-identical to .sdw/config.schema.json');
+
+  // Named consumer outside this spec's files: sdw-retro reads candidateMode.
+  const retroSource = fs.readFileSync(path.join(repoRoot, 'skills', 'sdw-retro', 'scripts', 'retro.cjs'), 'utf8');
+  assert.match(retroSource, /candidateMode/,
+    'the published retro.candidateMode key must match its named consumer sdw-retro');
+});
+
+const { spawnSync: spawnSync00165 } = require('node:child_process');
+const CONFIG_CLI_00165 = path.resolve(__dirname, '..', 'skills', 'sdw-config', 'scripts', 'sdw_config.cjs');
+const SKILLS_00165 = path.resolve(__dirname, '..', 'skills');
+
+function checkJson00165(root) {
+  const env = { ...process.env };
+  delete env.NODE_TEST_CONTEXT;
+  const res = spawnSync00165(process.execPath,
+    [CONFIG_CLI_00165, 'check', '--root', root, '--skills-root', SKILLS_00165, '--json'],
+    { encoding: 'utf8', env });
+  assert.equal(res.error || null, null, `check subprocess spawned cleanly: ${res.error}`);
+  return { code: res.status, stdout: res.stdout || '', stderr: res.stderr || '' };
+}
+
+test('00165 AC2: sdw-config check accepts retro.candidateMode without any schema-validation error naming that key', (t) => {
+  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00165-check-'));
+  try {
+    assert.equal(sdwConfig.cmdInit({ root: tmpDir }), 0, 'cmdInit succeeds');
+    const configPath = path.join(tmpDir, '.sdw', 'config.json');
+    const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
+    config.retro = config.retro || {};
+    config.retro.candidateMode = 'command';
+    fs.writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf8');
+    const before = fs.readFileSync(configPath);
+
+    const result = checkJson00165(tmpDir);
+    assert.equal(result.code, 0,
+      `check must exit 0 for retro.candidateMode "command"; got ${result.code}: ${result.stdout}${result.stderr}`);
+    let data;
+    try {
+      data = JSON.parse(result.stdout);
+    } catch (err) {
+      assert.fail(`check --json must emit parseable JSON: ${result.stdout}${result.stderr}`);
+    }
+    const errors = JSON.stringify(data.errors || []);
+    assert.doesNotMatch(errors, /candidateMode/i,
+      `no schema-validation error may name retro.candidateMode; got ${errors}`);
+    assert.equal(fs.readFileSync(configPath).toString(), before.toString(),
+      'check is read-only: config.json stays byte-identical');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
 
 
 
diff --git a/tests/sdw_config_defaults.test.cjs b/tests/sdw_config_defaults.test.cjs
index 21e5c17..47c812b 100644
--- a/tests/sdw_config_defaults.test.cjs
+++ b/tests/sdw_config_defaults.test.cjs
@@ -269,3 +269,94 @@ test('AC12: sync derives a default from the project schema that no code table co
   assert.equal(synced.spec00088Derived, 'derived-from-schema', 'sync materializes an unknown defaulted leaf from the schema');
   assert.equal(synced.spec00088Group.nested, 'nested-derived-from-schema', 'sync materializes unknown nested defaults from the schema');
 });
+
+// ---------------------------------------------------------------------------
+// 00165-us-243: sync must materialize the three retro candidate keys from the
+// SHIPPED schema copy, not only from the embedded DEFAULT_SCHEMA. A workspace
+// whose schema copy is refreshed from the published .sdw/config.schema.json is
+// the exact scenario the fix targets. TDD-red today: that published copy omits
+// the keys, so sync adds nothing; GREEN once both published copies declare them.
+// ---------------------------------------------------------------------------
+
+const REPO_SCHEMA_00165 = path.resolve(__dirname, '..', '.sdw', 'config.schema.json');
+
+function usePublishedSchema00165(root) {
+  fs.copyFileSync(REPO_SCHEMA_00165, schemaPath(root));
+}
+
+test('00165 AC3: sync materializes the three retro candidate keys from the published schema and preserves configured values', (t) => {
+  const root = makeProject(t);
+  usePublishedSchema00165(root);
+  const file = configPath(root);
+  const config = readJson(file);
+  config.retro = config.retro || {};
+  delete config.retro.candidateMode;
+  delete config.retro.candidateModel;
+  delete config.retro.candidateEffort;
+  // Operator values that sync must never overwrite.
+  config.retro.enabled = true;
+  config.retro.followUp = 'record';
+  config.scoreMin = 4;
+  writeJson(file, config);
+
+  const proc = run(root, 'sync', ['--json']);
+  assert.equal(proc.status, 0, `sync must succeed, got ${proc.status}: ${output(proc)}`);
+
+  const synced = readJson(file);
+  assert.equal(synced.retro.candidateMode, 'none',
+    'sync must add an absent candidateMode with the exact schema default "none"');
+  assert.equal(synced.retro.candidateModel, null,
+    'sync must add an absent candidateModel with the exact schema default null');
+  assert.equal(synced.retro.candidateEffort, null,
+    'sync must add an absent candidateEffort with the exact schema default null');
+  assert.equal(synced.retro.enabled, true, 'sync preserves the configured retro.enabled');
+  assert.equal(synced.retro.followUp, 'record', 'sync preserves the configured retro.followUp');
+  assert.equal(synced.scoreMin, 4, 'sync preserves the configured scoreMin');
+
+  const added = JSON.parse(proc.stdout).added || [];
+  for (const keyPath of ['retro.candidateMode', 'retro.candidateModel', 'retro.candidateEffort']) {
+    assert.ok(added.includes(keyPath), `sync must report adding ${keyPath}`);
+  }
+
+  // Idempotent: a second sync changes nothing.
+  const afterFirst = fs.readFileSync(file, 'utf8');
+  const second = run(root, 'sync');
+  assert.equal(second.status, 0, `second sync must succeed, got ${second.status}: ${output(second)}`);
+  assert.equal(fs.readFileSync(file, 'utf8'), afterFirst,
+    'a second sync must not rewrite a config that already has all defaults');
+});
+
+test('00165 AC3: sync preserves an already-configured retro.candidateMode "command" across repeated attempts (legacy config)', (t) => {
+  const root = makeProject(t);
+  usePublishedSchema00165(root);
+  const file = configPath(root);
+  const config = readJson(file);
+  config.retro = config.retro || {};
+  config.retro.candidateMode = 'command'; // explicit value from a config that predates the fix
+  delete config.retro.candidateModel;
+  delete config.retro.candidateEffort;
+  writeJson(file, config);
+
+  for (const attempt of ['first', 'second']) {
+    const proc = run(root, 'sync');
+    assert.equal(proc.status, 0, `${attempt} sync must succeed: ${output(proc)}`);
+    const synced = readJson(file);
+    assert.equal(synced.retro.candidateMode, 'command',
+      `${attempt} sync must keep the explicit candidateMode "command", never overwrite with "none"`);
+    assert.equal(synced.retro.candidateModel, null,
+      `${attempt} sync must add the absent candidateModel with default null`);
+    assert.equal(synced.retro.candidateEffort, null,
+      `${attempt} sync must add the absent candidateEffort with default null`);
+  }
+});
+
+test('00165 AC3 negative: sync fails closed on an invalid published schema without touching the config', (t) => {
+  const root = makeProject(t);
+  fs.writeFileSync(schemaPath(root), '{ not valid JSON', 'utf8');
+  const before = fs.readFileSync(configPath(root));
+  const proc = run(root, 'sync');
+  assert.equal(proc.status, 1, `sync must exit 1 on invalid schema: ${output(proc)}`);
+  assert.match(output(proc), /Invalid JSON/i, 'the failure names invalid JSON');
+  assert.equal(fs.readFileSync(configPath(root)).toString(), before.toString(),
+    'config.json stays byte-identical after a failed sync');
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
