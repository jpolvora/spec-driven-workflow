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

# Conformance judge — 00189-us-300-fix-sdw-run-task-prompt-evidence

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (6)
- AC1: The system shall document `exactFileWaivers` in every generated task prompt evidence schema, including the accepted entry shape and guidance to record a waiver with a non-empty reason for an exact-file path intentionally left unchanged.
- AC2: When a worker leaves an exact-file path inside its write set unchanged and records a waiver with a non-empty reason in the documented shape, the system shall accept the evidence at `task finish` without host amendment.
- AC3: When an exact-file path inside the write set is neither changed nor waived, the system shall still reject the evidence at `task finish` and name the path (existing protection retained).
- AC4: The generated prompt evidence schema shall document every other worker-actionable finish field confirmed by the audit (including `noChange`/`noChangeReason` eligibility where applicable), while host-only Step 3 coverage waivers shall not be presented as worker evidence fields.
- AC5: The system shall continue to document `acEvidence` conditionally in turbo task prompts as today, and shall keep non-turbo prompt rendering deterministic.
- AC6: If a worker-actionable field accepted by `task finish` is missing from the generated prompt schema, then the contract tests shall fail, and `npm test` shall pass on Node 22.

## Code diff (5 file(s), 26837 byte(s))

### Touched files
- skills/sdw-run/scripts/implementation_runner.cjs
- skills/sdw-run/templates/evidence-notes.md
- tests/sdw_run_evidence_schema.test.cjs
- tests/sdw_run_implementation.test.cjs
- tests/sdw_run_prompt_templates.test.cjs

```diff
diff --git a/skills/sdw-run/scripts/implementation_runner.cjs b/skills/sdw-run/scripts/implementation_runner.cjs
index 5b44def..043f7a4 100644
--- a/skills/sdw-run/scripts/implementation_runner.cjs
+++ b/skills/sdw-run/scripts/implementation_runner.cjs
@@ -315,6 +315,12 @@ function renderTaskPrompt(options) {
     ...(task.turbo === true ? {
       acEvidence: Object.fromEntries(assignedAcs.map((ac) => [ac.id, '<existing project-relative file>::<test name or line>']))
     } : {}),
+    exactFileWaivers: [{
+      path: '<project-relative exact-file path intentionally left unchanged>',
+      reason: '<non-empty truthful reason it was left unchanged; never a token edit made only to satisfy the gate>'
+    }],
+    noChange: false,
+    noChangeReason: '<non-empty reason; required only when noChange is true>',
     tests: [{
       name: '<short test name>',
       status: '',
diff --git a/skills/sdw-run/templates/evidence-notes.md b/skills/sdw-run/templates/evidence-notes.md
index 42d7f0c..c730ce8 100644
--- a/skills/sdw-run/templates/evidence-notes.md
+++ b/skills/sdw-run/templates/evidence-notes.md
@@ -1,5 +1,7 @@
 - `status`: `success` when every assigned criterion is met; otherwise `partial`, `failed`, or `blocked`.
 - `acIds`: the assigned criteria this task satisfies.
 - `filesChanged`: project-relative paths you actually modified or created{{FILES_CHANGED_SUFFIX}}.
+- `exactFileWaivers`: use only when an exact-file path inside your write set is intentionally left unchanged. Record one entry per such path as `{"path": "<project-relative exact-file path>", "reason": "<non-empty, truthful reason it was left unchanged>"}`. The reason must be non-empty; never make a token edit solely to satisfy the exact-file coverage gate. Omit the field (or use `[]`) when every exact-file path is changed or none applies.
+- `noChange` / `noChangeReason`: use only when the assigned criteria are already satisfied by the baseline and no work is needed (an honest no-work completion). Set `noChange: true`, `filesChanged: []`, `status: "success"`, a non-empty `noChangeReason`, and at least one named passing test. Leave `noChange` false (or omit both fields) otherwise; `noChange` is never a substitute for an exact-file waiver.
 - `tests`: only commands you actually ran, with their real result; `[]` when nothing is testable. Each entry must be `{"name": "...", "status": "passed|failed|skipped", "command": "...", "result": "..."}` with a non-empty `name` and `status` one of `passed` | `failed` | `skipped`. Record TDD red runs and other failing runs honestly as `failed`; never omit a failing run or mark it `passed`.
 {{SUMMARY_BULLET}}
diff --git a/tests/sdw_run_evidence_schema.test.cjs b/tests/sdw_run_evidence_schema.test.cjs
index bacd8af..45aad72 100644
--- a/tests/sdw_run_evidence_schema.test.cjs
+++ b/tests/sdw_run_evidence_schema.test.cjs
@@ -93,3 +93,195 @@ test('AC1: validator requires the documented shape (first-pass rejection cause)'
   assert.ok(undocumented.errors.some((e) => e.includes('"name"')), 'rejection names missing name');
   assert.ok(undocumented.errors.some((e) => e.includes('invalid status')), 'rejection names invalid status');
 });
+
+// ---------------------------------------------------------------------------
+// 00189 AC1: every generated task prompt documents the worker-actionable
+// exactFileWaivers field. A worker whose prompt omits this field is rejected at
+// task finish for an undisclosed field, so the schema block is the sole brief.
+// ---------------------------------------------------------------------------
+
+function evidenceSectionFor(task, options = {}) {
+  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-evidence-waiver-'));
+  try {
+    const rendered = implementationRunner.renderTaskPrompt({
+      targetRoot: dir,
+      specSlug: options.specSlug || '00189-us-300-fix-sdw-run-task-prompt-evidence',
+      runId: options.runId || 'run-00189-evidence',
+      task,
+      specAcs: options.specAcs || [{ id: 'AC1', text: 'The system shall document exactFileWaivers in the evidence schema.' }],
+      enableTestingFeatures: options.enableTestingFeatures
+    });
+    const prompt = fs.readFileSync(rendered.promptFileAbs, 'utf8');
+    const start = prompt.indexOf('## Evidence Schema');
+    assert.notEqual(start, -1, 'prompt contains an Evidence Schema section');
+    const end = prompt.indexOf('## Report Contract', start);
+    return end === -1 ? prompt.slice(start) : prompt.slice(start, end);
+  } finally {
+    fs.rmSync(dir, { recursive: true, force: true });
+  }
+}
+
+test('00189 AC1: test-author Evidence Schema documents exactFileWaivers with the canonical {path, reason} array entry', () => {
+  const section = evidenceSectionFor({
+    id: 'task-1-test',
+    role: 'test_author',
+    title: 'Author Tests',
+    coveredAcs: ['AC1'],
+    targetFiles: ['tests/sdw_run_evidence_schema.test.cjs']
+  });
+  assert.match(section, /"exactFileWaivers"\s*:/, 'Evidence Schema lists the exactFileWaivers field');
+  const entry = section.match(/"exactFileWaivers"\s*:\s*\[\s*\{([\s\S]*?)\}\s*\]/);
+  assert.ok(entry, 'Evidence Schema shows exactFileWaivers as an array of entry objects, not only an empty []');
+  for (const key of ['path', 'reason']) {
+    assert.match(entry[1], new RegExp(`"${key}"\\s*:`), `exactFileWaivers entry documents "${key}"`);
+  }
+});
+
+test('00189 AC1: Evidence Schema guidance explains when to waive, requires a non-empty reason, and forbids token edits', () => {
+  const section = evidenceSectionFor({
+    id: 'task-1-test',
+    role: 'test_author',
+    title: 'Author Tests',
+    coveredAcs: ['AC1'],
+    targetFiles: ['tests/sdw_run_evidence_schema.test.cjs']
+  });
+  assert.match(section, /exact[- ]?file/i, 'guidance names the exact-file path');
+  assert.match(section, /unchanged/i, 'guidance covers an exact-file path intentionally left unchanged');
+  assert.match(section, /non-empty/i, 'guidance requires a non-empty reason');
+  assert.match(section, /token edit/i, 'guidance forbids a token edit made only to satisfy the gate');
+});
+
+test('00189 AC1: implementation prompt Evidence Schema documents exactFileWaivers too (every generated task prompt)', () => {
+  const section = evidenceSectionFor({
+    id: 'task-2-impl',
+    role: 'implementation',
+    title: 'Implement',
+    coveredAcs: ['AC1'],
+    targetFiles: ['src/required-exact.cjs']
+  }, { enableTestingFeatures: true });
+  assert.match(section, /"exactFileWaivers"\s*:/, 'the implementation task prompt also lists exactFileWaivers');
+  const entry = section.match(/"exactFileWaivers"\s*:\s*\[\s*\{([\s\S]*?)\}\s*\]/);
+  assert.ok(entry, 'the implementation task prompt shows the same canonical array entry shape');
+  for (const key of ['path', 'reason']) {
+    assert.match(entry[1], new RegExp(`"${key}"\\s*:`), `implementation waiver entry documents "${key}"`);
+  }
+});
+
+// ---------------------------------------------------------------------------
+// 00189 Task 2 (AC4/AC5/AC6): the worker-facing Evidence Schema must document
+// every field `task finish` accepts from worker evidence. The named consumers
+// are skills/sdw-run/scripts/sdw_run.cjs (cmdTaskFinish) and
+// skills/sdw-run/scripts/evidence_validator.cjs (validateEvidence); they are the
+// source of truth for the inventory below. Host-only Step 3 coverage waivers
+// come from orchestrator state, not worker evidence, so they stay out of the
+// worker schema.
+// ---------------------------------------------------------------------------
+
+const FINISH_SOURCE = path.resolve(__dirname, '../skills/sdw-run/scripts/sdw_run.cjs');
+const VALIDATOR_SOURCE = path.resolve(__dirname, '../skills/sdw-run/scripts/evidence_validator.cjs');
+
+function finishReadFields() {
+  const fields = new Set();
+  const finishSource = fs.readFileSync(FINISH_SOURCE, 'utf8');
+  for (const match of finishSource.matchAll(/evidenceData\.([A-Za-z_]\w*)/g)) {
+    fields.add(match[1]);
+  }
+  const validatorSource = fs.readFileSync(VALIDATOR_SOURCE, 'utf8');
+  for (const match of validatorSource.matchAll(/\bevidence\.([A-Za-z_]\w*)/g)) {
+    fields.add(match[1]);
+  }
+  return fields;
+}
+
+function fieldDocumented(section, field) {
+  return section.includes(`"${field}"`) || section.includes(`\`${field}\``);
+}
+
+function task2Sections() {
+  const worker = {
+    id: 'task-2-impl', role: 'implementation', title: 'Implement',
+    coveredAcs: ['AC1'], targetFiles: ['src/a.cjs']
+  };
+  return {
+    nonTurbo: evidenceSectionFor(worker),
+    turbo: evidenceSectionFor({ ...worker, id: 'task-turbo', turbo: true })
+  };
+}
+
+test('00189 AC4: non-turbo Evidence Schema documents noChange/noChangeReason with their eligibility', () => {
+  const { nonTurbo } = task2Sections();
+  assert.ok(fieldDocumented(nonTurbo, 'noChange'), 'Evidence Schema documents the noChange field');
+  assert.ok(fieldDocumented(nonTurbo, 'noChangeReason'), 'Evidence Schema documents the noChangeReason field');
+  const at = nonTurbo.search(/noChange/i);
+  assert.ok(at >= 0, 'the no-change contract appears in the rendered schema');
+  const guidance = nonTurbo.slice(at);
+  assert.match(guidance, /non-empty/i, 'no-change guidance requires a non-empty reason');
+  assert.match(guidance, /passing/i, 'no-change guidance requires a named passing test');
+  assert.match(guidance, /already satisfied|no-work/i, 'no-change guidance pins the honest already-satisfied completion');
+});
+
+test('00189 AC4: host-only Step 3 coverage waivers are not presented as worker evidence fields', () => {
+  const { nonTurbo, turbo } = task2Sections();
+  for (const section of [nonTurbo, turbo]) {
+    for (const hostOnly of ['exactFileCoverage', 'waiverReason', 'coverage.waivers', 'step3Output']) {
+      assert.ok(!section.includes(hostOnly), `host-only Step 3 field "${hostOnly}" must not appear in the worker Evidence Schema`);
+    }
+  }
+  const finishSource = fs.readFileSync(FINISH_SOURCE, 'utf8');
+  assert.match(
+    finishSource,
+    /step3Output\.exactFileCoverage[\s\S]{0,120}state\.exactFileCoverage/,
+    'Step 3 coverage waivers are collected from orchestrator state, not worker evidence'
+  );
+  assert.ok(!/evidenceData\.exactFileCoverage/.test(finishSource),
+    'task finish never reads Step 3 coverage from worker evidence');
+});
+
+test('00189 AC5: acEvidence is documented conditionally in turbo prompts only', () => {
+  const { nonTurbo, turbo } = task2Sections();
+  assert.ok(fieldDocumented(turbo, 'acEvidence'), 'turbo Evidence Schema documents acEvidence');
+  assert.match(turbo, /acEvidence[\s\S]{0,400}assigned acceptance criterion/i,
+    'the turbo gate explains that acEvidence covers every assigned criterion');
+  assert.ok(!fieldDocumented(nonTurbo, 'acEvidence'), 'non-turbo Evidence Schema does not document acEvidence');
+  assert.ok(!/Turbo evidence gate/.test(nonTurbo), 'non-turbo prompts carry no turbo evidence gate');
+});
+
+test('00189 AC5: non-turbo prompt rendering is deterministic across repeated renders', () => {
+  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00189-determinism-'));
+  try {
+    const options = {
+      targetRoot: dir,
+      specSlug: '00189-determinism',
+      runId: 'run-00189-determinism',
+      specAcs: [{ id: 'AC1', text: 'The system shall render prompts deterministically.' }],
+      task: { id: 'task-2-impl', role: 'implementation', title: 'Implement', coveredAcs: ['AC1'], targetFiles: ['src/a.cjs'] }
+    };
+    const first = fs.readFileSync(implementationRunner.renderTaskPrompt(options).promptFileAbs);
+    const second = fs.readFileSync(implementationRunner.renderTaskPrompt(options).promptFileAbs);
+    assert.deepEqual(first, second, 'identical render inputs produce byte-identical non-turbo prompts');
+    assert.ok(!second.toString('utf8').includes('acEvidence'),
+      'the deterministic non-turbo prompt has no turbo-only acEvidence field');
+  } finally {
+    fs.rmSync(dir, { recursive: true, force: true });
+  }
+});
+
+test('00189 AC6: schema-completeness guard fails when a worker-actionable finish field is undocumented', () => {
+  const inventory = finishReadFields();
+  // waivedExactFiles is an accepted legacy alias that the spec's human-owned
+  // decision leaves undocumented; it stays valid but is not a required field.
+  const compatibilityAliases = new Set(['waivedExactFiles']);
+  assert.ok(inventory.has('waivedExactFiles'), 'setup: task finish accepts the waivedExactFiles alias');
+  const required = [...inventory].filter((field) => !compatibilityAliases.has(field));
+  for (const field of ['taskId', 'status', 'acIds', 'filesChanged', 'tests', 'summary',
+    'exactFileWaivers', 'noChange', 'noChangeReason', 'acEvidence']) {
+    assert.ok(required.includes(field), `audit inventory includes worker-actionable field "${field}"`);
+  }
+  const { nonTurbo, turbo } = task2Sections();
+  const missing = required.filter((field) => {
+    const section = field === 'acEvidence' ? turbo : nonTurbo;
+    return !fieldDocumented(section, field);
+  });
+  assert.deepEqual(missing, [],
+    `worker-actionable fields accepted by task finish but missing from the generated prompt schema: ${missing.join(', ')}`);
+});
diff --git a/tests/sdw_run_implementation.test.cjs b/tests/sdw_run_implementation.test.cjs
index c936cab..6879bcd 100644
--- a/tests/sdw_run_implementation.test.cjs
+++ b/tests/sdw_run_implementation.test.cjs
@@ -613,3 +613,257 @@ test('sdw-run rejects unchanged claimed files even when unrelated dirt exists',
     fs.rmSync(tmpDir, { recursive: true, force: true });
   }
 });
+
+// ---------------------------------------------------------------------------
+// 00189 AC2 + AC3: exactFileWaivers documented shape honored at task finish,
+// while an in-set Exact file left unaddressed is still rejected by name.
+// These exercise the named producer (implementation_runner.renderTaskPrompt)
+// and the named consumer (sdw_run.cmdTaskFinish) as a single fixture, so a
+// worker following only its prompt can finish without a host amendment.
+// ---------------------------------------------------------------------------
+const EXACT_FILE = 'src/required-exact.cjs';
+const IMPL_FILE = 'src/impl-00189.cjs';
+const EXACT_TASK_ID = 'task-1-impl';
+const EXACT_SLUG = '00189-exact-fixture';
+
+function exactFixtureRoot() {
+  return fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00189-exact-'));
+}
+
+function seedExactState(root, options = {}) {
+  const runId = options.runId || 'run-00189-exact';
+  const writeSet = options.writeSet || [IMPL_FILE, EXACT_FILE];
+  const exactFiles = options.exactFiles || [EXACT_FILE];
+  const specRel = `.sdw/specs/${EXACT_SLUG}.md`;
+  fs.mkdirSync(path.join(root, '.sdw', 'specs'), { recursive: true });
+  fs.writeFileSync(path.join(root, specRel), [
+    '---',
+    `slug: ${EXACT_SLUG}`,
+    'title: "00189 Exact fixture"',
+    '---',
+    '# 00189 Exact fixture',
+    '',
+    '## Acceptance Criteria',
+    '- AC1: The system shall document exactFileWaivers in the evidence schema.',
+    '',
+    `Exact files and symbols: ${exactFiles.map((f) => `\`${f}\``).join(', ')}.`,
+    ''
+  ].join('\n'), 'utf8');
+
+  for (const rel of [IMPL_FILE, EXACT_FILE]) {
+    const abs = path.join(root, rel);
+    fs.mkdirSync(path.dirname(abs), { recursive: true });
+    if (!fs.existsSync(abs)) fs.writeFileSync(abs, `fixture ${rel}\n`, 'utf8');
+  }
+
+  const task = { id: EXACT_TASK_ID, role: 'implementation', title: 'Implement', coveredAcs: ['AC1'], targetFiles: writeSet };
+  const later = { id: 'task-2-impl', role: 'implementation', title: 'Later', coveredAcs: [], targetFiles: [] };
+  const state = {
+    orchestrator: 'sdw-run',
+    runId,
+    specSlug: EXACT_SLUG,
+    specPath: specRel,
+    status: 'running',
+    currentStep: 4,
+    totalSteps: 8,
+    steps: {
+      3: { name: 'dag', status: 'completed', output: { tasks: [task, later] } },
+      4: {
+        name: 'implementation',
+        status: 'awaiting_implementation',
+        tasks: {
+          [EXACT_TASK_ID]: {
+            id: EXACT_TASK_ID,
+            role: 'implementation',
+            title: 'Implement',
+            status: 'dispatched',
+            coveredAcs: ['AC1'],
+            targetFiles: writeSet
+          }
+        },
+        gates: {},
+        dispatch: {
+          activeTaskId: EXACT_TASK_ID,
+          sequence: 1,
+          dispatchedAt: '2026-01-01T00:00:00.000Z',
+          abandonments: []
+        }
+      }
+    },
+    dagTasks: [task, later]
+  };
+  stateManager.saveRunState(root, state);
+  return runId;
+}
+
+function writeExactEvidence(root, filesChanged, extra = {}, rel = '.sdw/state/00189-evidence.json') {
+  const abs = path.join(root, rel);
+  fs.mkdirSync(path.dirname(abs), { recursive: true });
+  fs.writeFileSync(abs, JSON.stringify({
+    taskId: EXACT_TASK_ID,
+    status: 'success',
+    acIds: ['AC1'],
+    filesChanged,
+    tests: [{ name: 'focused check', status: 'passed', command: 'node --check src/impl-00189.cjs', result: 'exit 0' }],
+    summary: '00189 exact-file fixture evidence',
+    ...extra
+  }, null, 2), 'utf8');
+  return rel;
+}
+
+function finishExact(root, runId, evidenceRel) {
+  const captured = [];
+  const originals = { error: console.error, log: console.log, warn: console.warn };
+  const capture = (...args) => { captured.push(args.map(String).join(' ')); };
+  console.error = capture;
+  console.log = capture;
+  console.warn = capture;
+  let code;
+  try {
+    code = sdwRun.cmdTaskFinish({
+      root,
+      runId,
+      taskId: EXACT_TASK_ID,
+      evidencePath: evidenceRel,
+      noWorktrees: true,
+      noTaskCheckpoint: true,
+      skipSecurity: true
+    });
+  } finally {
+    console.error = originals.error;
+    console.log = originals.log;
+    console.warn = originals.warn;
+  }
+  return { code, output: captured.join('\n') };
+}
+
+test('00189 AC2: a documented-shape waiver lets task finish accept an unchanged in-set Exact file without host amendment', () => {
+  const root = exactFixtureRoot();
+  try {
+    const runId = seedExactState(root);
+    const rendered = implementationRunner.renderTaskPrompt({
+      targetRoot: root,
+      specSlug: EXACT_SLUG,
+      runId,
+      task: { id: EXACT_TASK_ID, role: 'implementation', title: 'Implement', coveredAcs: ['AC1'], targetFiles: [IMPL_FILE, EXACT_FILE] },
+      specAcs: [{ id: 'AC1', text: 'The system shall document exactFileWaivers in the evidence schema.' }],
+      enableTestingFeatures: true
+    });
+    const prompt = fs.readFileSync(rendered.promptFileAbs, 'utf8');
+    const start = prompt.indexOf('## Evidence Schema');
+    assert.notEqual(start, -1, 'the worker prompt has an Evidence Schema section');
+    const end = prompt.indexOf('## Report Contract', start);
+    const section = end === -1 ? prompt.slice(start) : prompt.slice(start, end);
+    const entry = section.match(/"exactFileWaivers"\s*:\s*\[\s*\{([\s\S]*?)\}\s*\]/);
+    assert.ok(entry, 'the worker prompt teaches the exactFileWaivers array entry shape it will accept');
+    for (const key of ['path', 'reason']) {
+      assert.match(entry[1], new RegExp(`"${key}"\\s*:`), `the documented waiver entry uses "${key}"`);
+    }
+
+    const evidenceRel = writeExactEvidence(root, [IMPL_FILE], {
+      exactFileWaivers: [{ path: EXACT_FILE, reason: 'Exact file intentionally unchanged; already satisfied by the baseline.' }]
+    });
+    const { code, output } = finishExact(root, runId, evidenceRel);
+    assert.equal(code, 0, `task finish accepts the prompt-documented waiver; output=${output}`);
+    const state = stateManager.loadRunState(root, runId);
+    assert.equal(state.steps[4].tasks[EXACT_TASK_ID].status, 'completed', 'the task completes with no host amendment');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00189 AC3: an in-set Exact file neither changed nor waived is rejected by name and stays dispatched', () => {
+  const root = exactFixtureRoot();
+  try {
+    const runId = seedExactState(root);
+    const { code, output } = finishExact(root, runId, writeExactEvidence(root, [IMPL_FILE]));
+    assert.notEqual(code, 0, 'an unchanged, unwaived in-set Exact file must reject task finish');
+    assert.ok(output.includes(EXACT_FILE), `the rejection names the exact path; output=${output}`);
+    const state = stateManager.loadRunState(root, runId);
+    assert.equal(state.steps[4].dispatch.activeTaskId, EXACT_TASK_ID, 'the rejected task stays dispatched');
+    const record = state.steps[4].tasks[EXACT_TASK_ID];
+    assert.ok(
+      Array.isArray(record.exactFileFlags) && record.exactFileFlags.some((flag) => flag.path === EXACT_FILE),
+      'the rejected attempt records the exact path in exactFileFlags'
+    );
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00189 AC3: an empty-reason waiver is not a waiver, so rejection still names the path across repeated attempts', () => {
+  const root = exactFixtureRoot();
+  try {
+    const runId = seedExactState(root);
+
+    const first = finishExact(root, runId, writeExactEvidence(root, [IMPL_FILE], {
+      exactFileWaivers: [{ path: EXACT_FILE, reason: '   ' }]
+    }, '.sdw/state/00189-empty-reason.json'));
+    assert.notEqual(first.code, 0, 'a whitespace-only reason is ignored, not accepted as a waiver');
+    assert.ok(first.output.includes(EXACT_FILE), `the first rejection names the path; output=${first.output}`);
+    const afterFirst = stateManager.loadRunState(root, runId);
+    assert.equal(afterFirst.steps[4].dispatch.activeTaskId, EXACT_TASK_ID, 'the task stays dispatched after the first rejection');
+
+    const second = finishExact(root, runId, writeExactEvidence(root, [IMPL_FILE], {}, '.sdw/state/00189-no-waiver.json'));
+    assert.notEqual(second.code, 0, 'a second attempt with no waiver is still rejected');
+    assert.ok(second.output.includes(EXACT_FILE), `the second rejection names its own path; output=${second.output}`);
+
+    const third = finishExact(root, runId, writeExactEvidence(root, [IMPL_FILE], {
+      exactFileWaivers: [{ path: EXACT_FILE, reason: 'Exact file intentionally unchanged by this fixture task.' }]
+    }, '.sdw/state/00189-valid-waiver.json'));
+    assert.equal(third.code, 0, `the corrected waiver is accepted; output=${third.output}`);
+    const afterThird = stateManager.loadRunState(root, runId);
+    const completed = afterThird.steps[4].tasks[EXACT_TASK_ID];
+    assert.equal(completed.status, 'completed', 'the task completes on the corrected retry');
+    assert.equal(
+      Object.prototype.hasOwnProperty.call(completed, 'exactFileFlags'),
+      false,
+      'the completed record carries no stale exactFileFlags'
+    );
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+// ---------------------------------------------------------------------------
+// 00189 AC4: the no-change completion path is already accepted by `task finish`
+// (see tests/sdw_run_no_change_finish.test.cjs). The missing piece is the
+// worker-facing contract: a worker whose prompt omits noChange/noChangeReason
+// cannot discover the accepted path. This ties the rendered prompt to the
+// documented-shape no-change evidence the finish consumer accepts.
+// ---------------------------------------------------------------------------
+test('00189 AC4: a prompt-documented no-change contract finishes an already-satisfied task without host amendment', () => {
+  const root = exactFixtureRoot();
+  try {
+    const runId = seedExactState(root, { writeSet: [IMPL_FILE], exactFiles: [] });
+    const rendered = implementationRunner.renderTaskPrompt({
+      targetRoot: root,
+      specSlug: EXACT_SLUG,
+      runId,
+      task: { id: EXACT_TASK_ID, role: 'implementation', title: 'Implement', coveredAcs: ['AC1'], targetFiles: [IMPL_FILE] },
+      specAcs: [{ id: 'AC1', text: 'The system shall document noChange/noChangeReason in the evidence schema.' }],
+      enableTestingFeatures: true
+    });
+    const prompt = fs.readFileSync(rendered.promptFileAbs, 'utf8');
+    const start = prompt.indexOf('## Evidence Schema');
+    assert.notEqual(start, -1, 'the worker prompt has an Evidence Schema section');
+    const end = prompt.indexOf('## Report Contract', start);
+    const section = end === -1 ? prompt.slice(start) : prompt.slice(start, end);
+
+    const evidenceRel = writeExactEvidence(root, [], {
+      noChange: true,
+      noChangeReason: 'AC1 is already satisfied by the baseline; verified by the named passing test.'
+    });
+    const { code, output } = finishExact(root, runId, evidenceRel);
+    assert.equal(code, 0, `task finish accepts a documented-shape no-change completion; output=${output}`);
+    const state = stateManager.loadRunState(root, runId);
+    const record = state.steps[4].tasks[EXACT_TASK_ID];
+    assert.equal(record.status, 'completed', 'the task completes with no host amendment');
+    assert.equal(record.noChange, true, 'the no-change marker is recorded');
+
+    assert.match(section, /"noChange"\s*:/, 'the worker prompt teaches the noChange field it will accept');
+    assert.match(section, /"noChangeReason"\s*:/, 'the worker prompt teaches the noChangeReason field it will accept');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
diff --git a/tests/sdw_run_prompt_templates.test.cjs b/tests/sdw_run_prompt_templates.test.cjs
index efca720..84149cb 100644
--- a/tests/sdw_run_prompt_templates.test.cjs
+++ b/tests/sdw_run_prompt_templates.test.cjs
@@ -73,7 +73,7 @@ test('AC3: implementation prompt hash matches the pre-refactor golden', () => {
     // pin stays byte-exact everywhere else. The pin assertion inlines the
     // normalization call so the AC3 audit below can verify it syntactically.
     const raw = renderGoldenImplementationPrompt(base);
-    assert.equal(sha256(implementationRunner.normalizePromptPaths(raw)), '1cafbd44c8e4c87ecabe0178b652642e69def5455fa90b532fcccf35b9a09098');
+    assert.equal(sha256(implementationRunner.normalizePromptPaths(raw)), '452be1765706ec0a8ee07bc6a53a2596171c425ecb315b78660817744b771e21');
   } finally {
     fs.rmSync(base, { recursive: true, force: true });
   }
@@ -179,7 +179,7 @@ test('00130 AC1: the finish-command script path is normalized out of the prompt
     );
     assert.equal(
       sha256(implementationRunner.normalizePromptPaths(raw)),
-      '1cafbd44c8e4c87ecabe0178b652642e69def5455fa90b532fcccf35b9a09098',
+      '452be1765706ec0a8ee07bc6a53a2596171c425ecb315b78660817744b771e21',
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

## Step 4 Test Gate (reusable)
- Step 4 test gate passed on the identical tree. Rely on this gate result as evidence for the delivered change.
- Recorded gate: status passed; scope affected; selected suites tests/my_test.test.cjs, tests/sdw_00161_parallel_dag_finish.test.cjs, tests/sdw_00161_parallel_dag_resume.test.cjs, tests/sdw_00161_parallel_dag_worktree_cleanup.test.cjs, tests/sdw_00168_preflight_staleness.test.cjs, tests/sdw_00169_task_write_set.test.cjs, tests/sdw_effort_variants.test.cjs, tests/sdw_enable_testing_features.test.cjs, tests/sdw_invariants_brief_quality.test.cjs, tests/sdw_run_evidence_schema.test.cjs, tests/sdw_run_implementation.test.cjs, tests/sdw_run_no_change_finish.test.cjs, tests/sdw_run_prompt_templates.test.cjs, tests/sdw_sandbox.test.cjs, tests/sdw_step_artifacts.test.cjs, tests/sdw_worker_environment.test.cjs; total tests 164; duration 66369 ms.
- Do not rerun the full test suite. You may run affected or targeted suites only.
