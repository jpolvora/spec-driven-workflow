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

# Conformance judge — 00188-us-299-fix-sdw-project-reverse-specs-ge

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (6)
- AC1: When `sdw-project reverse-specs` runs on a constitution bundle containing an area whose prose carries a never-implements prohibition, the system shall generate that area's reverse-spec such that `validate_spec.cjs --mode=authoring` reports PASS for it.
- AC2: When `sdw-project reverse-specs` runs on the current HEAD constitution bundle with only constitution files present, the system shall exit 0 and write one reverse-spec per area plus the project architecture spec first, each passing authoring validation, with gaps reported rather than hidden.
- AC3: When a hand-authored specification contains a genuine Area 1 prohibition contradicted by an affirmative Area 2 step, the system shall still report the area-conflict defect and exit non-zero.
- AC4: The system shall generate reverse-specs containing no references to original specification files and carrying only neutral constitution provenance (spec 00135 AC4 retained).
- AC5: When generation or staging validation fails, the system shall exit 1 and leave any previous output directory intact (spec 00135 staging semantics retained).
- AC6: When regression tests run, the system shall cover the prohibition-bearing fixture end to end and pass `npm test` on Node 22.

## Code diff (5 file(s), 25817 byte(s))

### Touched files
- .sdw/specs/index.specs.md
- skills/sdw-project/references/constitution_format.md
- skills/sdw-project/scripts/sdw_project.cjs
- tests/sdw_project_reverse_specs.test.cjs
- tests/sdw_spec_dual_layer_areas.test.cjs

```diff
diff --git a/.sdw/specs/index.specs.md b/.sdw/specs/index.specs.md
index 3b0553c..5fd8a82 100644
--- a/.sdw/specs/index.specs.md
+++ b/.sdw/specs/index.specs.md
@@ -185,6 +185,7 @@ Central repository index tracking specification lifecycle states, metadata, and
 | 00185 | 00185-us-289-fix-sdw-spec-issue-create-derive | fix(sdw-spec): issue create derives the remote title from the body H1 | completed | medium | github | 2026-12-17 | PASS | - |
 | 00186 | 00186-us-293-fix-sdw-run-turbo-target-file-re | fix(sdw-run): turbo target-file resolution counts Exact-files declarations so the task write set covers the specification files | completed | medium | github | 2026-12-17 | PASS | - |
 | 00187 | 00187-us-294-fix-sdw-run-harness-detection-pr | fix(sdw-run): harness detection prefers the running session over installed-harness markers so subagents inherit the session harness | completed | medium | github | 2026-12-18 | PASS | - |
+| 00188 | 00188-us-299-fix-sdw-project-reverse-specs-ge | fix(sdw-project): reverse-specs generation fails authoring validation on prohibition-bearing areas | pending | medium | github | 2026-12-18 | PASS | - |
 
 ## Lean-Core Cut (2026-10-25)
 
diff --git a/skills/sdw-project/references/constitution_format.md b/skills/sdw-project/references/constitution_format.md
index 85f79ce..662339f 100644
--- a/skills/sdw-project/references/constitution_format.md
+++ b/skills/sdw-project/references/constitution_format.md
@@ -105,7 +105,7 @@ The agent-state block spans the whole area body (Current state plus the reconstr
 - **Bundle-only reading:** input is the router file (`constitution.file`) plus files its relative links resolve to inside `constitution.areasDir` (split area subfiles, and related files linked from the router or an area inside that directory); inline bundles read the router's own area sections. Links escaping the constitution directory, and links into the output directory itself, are not followed and are reported. Original specification files, `index.specs.md`, and product code are never read.
 - **Output fence:** files are written only under `{areasDir}/reverse-specs` (default `{specsDir}/constitution/reverse-specs`) as `00001-<slug>.md`, `00002-<slug>.md`, … with no index file; original specifications and the registry are never written. A non-empty output directory refuses without `--force` (every existing file untouched); `--force` replaces the whole directory generate-then-swap through a staging sibling after every generated file passes `validate_spec.cjs --mode=authoring` inside staging, so any validation or generation failure exits `1` and leaves the previous directory intact. No new config key: the directory derives from `areasDir`.
 - **Granularity and order:** one reverse-spec per constitution area in router order, plus one project architecture specification first (`00001-project-architecture.md`) when project-level architecture content exists in the router. Numbering is a pure function of bundle content, so identical bundles produce identical numbering. `sdw-spec` scanning only reads the specifications root, so `reverse-specs/` output is never mistaken for real specifications.
-- **Content:** each generated specification is a self-contained current-state rewrite in the canonical format: the full title as the first H1, human prose directly below it, and `## Implementation Plan` above generated steps with `Done when:` gates, exact files the constitution names, EARS acceptance criteria, invariants, negative scenarios, and the `validate_spec.cjs --mode=authoring` command. It carries no references to original specification files and only neutral constitution provenance ("experimentally generated from the Product Constitution"). Binding behavior and observable contracts are expressed as requirements; the current stack recorded by the architecture content is expressed as the replaceable choice. Superseded behavior and history surfaces (ledger, Delivered features) are not carried over.
+- **Content:** each generated specification is a self-contained current-state rewrite in the canonical format: the full title as the first H1, human prose directly below it, and `## Implementation Plan` above generated steps with `Done when:` gates, exact files the constitution names, EARS acceptance criteria, invariants, negative scenarios, and the `validate_spec.cjs --mode=authoring` command. Generated steps are builder-scoped instructions that carry no area-name tokens, so a prohibition-bearing Area 1 line is preserved as an acceptance target rather than contradicted by a plan step. It carries no references to original specification files and only neutral constitution provenance ("experimentally generated from the Product Constitution"). Binding behavior and observable contracts are expressed as requirements; the current stack recorded by the architecture content is expressed as the replaceable choice. Superseded behavior and history surfaces (ledger, Delivered features) are not carried over.
 - **Gaps:** a broken constitution link or missing detail is reported (console and JSON `gaps`), marked in the generated specification under `### Gaps and assumptions`, and conversion continues from the readable remainder; summary-only pre-enrichment bundles still convert with such gaps. A missing or unreadable router file fails non-zero and writes nothing.
 
 Each implemented specification belongs to exactly one coarse area. Assignment precedence, highest first:
diff --git a/skills/sdw-project/scripts/sdw_project.cjs b/skills/sdw-project/scripts/sdw_project.cjs
index ecbc68d..1b9298b 100644
--- a/skills/sdw-project/scripts/sdw_project.cjs
+++ b/skills/sdw-project/scripts/sdw_project.cjs
@@ -1469,9 +1469,14 @@ function renderReverseSpec({ index, kind, areaObj, specDate }) {
   lines.push(`Establish a self-contained current-state specification for ${areaLabel} that a builder can use without the original material.`, '');
   const targets = [...new Set(areaObj.buckets.targets || [])];
   lines.push('### Steps', '');
-  lines.push(`1. Preserve the current-state behavior recorded for ${areaLabel} in this specification.`);
+  // Builder-scoped wording: generated steps describe what a builder produces
+  // from the recorded behavior, never an area performing its own delivery.
+  // They intentionally carry no area-name tokens: a prohibition-bearing Area 1
+  // line names the area and its barred verbs, so repeating those tokens here
+  // would trip the Area 1/Area 2 conflict detector on generated output.
+  lines.push('1. Preserve the current-state behavior recorded in this specification as the acceptance target for a builder.');
   lines.push('   Done when: the delivered behavior matches the current-state description and acceptance criteria.');
-  lines.push(`2. Implement every requirement and acceptance criterion recorded for ${areaLabel}.`);
+  lines.push("2. Have a builder produce the recorded behavior as a separate deliverable, keeping this specification's acceptance criteria satisfied.");
   lines.push('   Done when: the acceptance criteria and negative scenarios pass.');
   lines.push('3. Keep the generated specification authoring-valid through validation.');
   lines.push('   Done when: `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>` reports PASS.');
diff --git a/tests/sdw_project_reverse_specs.test.cjs b/tests/sdw_project_reverse_specs.test.cjs
index ace8e4d..b2014fa 100644
--- a/tests/sdw_project_reverse_specs.test.cjs
+++ b/tests/sdw_project_reverse_specs.test.cjs
@@ -370,3 +370,249 @@ test('AC9: sdw-spec scanners never mistake reverse-specs output for real specifi
   assert.ok(!entries.some((e) => String(e.slug || '').includes('beta-area') || String(e.filename || '').includes('reverse-specs')), 'scanner ignores reverse-specs files');
   assert.ok(entries.every((e) => !String(e.filename || '').includes('constitution')), 'scanner sees no constitution subtree files');
 });
+
+// --- 00188: prohibition-bearing area prose must not block generation --------
+
+// Head versions are read with git show so this test pins the HEAD constitution
+// bundle even when a maintainer-local reword sits uncommitted in the work tree.
+function headConstitutionBundle(t, label = 'head') {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), `sdw-reverse-188-${label}-`));
+  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
+  const specsDir = path.join(root, '.sdw', 'specs');
+  const areasDir = path.join(specsDir, 'constitution');
+  fs.mkdirSync(areasDir, { recursive: true });
+  writeFile(path.join(root, '.sdw', 'config.json'), JSON.stringify({
+    specsDir: '{projectRoot}/.sdw/specs',
+    constitution: { enabled: true, splitLines: 300 }
+  }, null, 2) + '\n', 'utf8');
+  const headFile = (rel) => {
+    const proc = spawnSync('git', ['show', `HEAD:${rel}`], { cwd: REPO_ROOT, encoding: 'utf8' });
+    assert.equal(proc.status, 0, `HEAD carries ${rel}: ${output(proc)}`);
+    return proc.stdout;
+  };
+  const router = headFile('.sdw/specs/constitution.md');
+  writeFile(path.join(specsDir, 'constitution.md'), router);
+  const tree = spawnSync('git', ['ls-tree', '-r', '--name-only', 'HEAD', '--', '.sdw/specs/constitution/'], { cwd: REPO_ROOT, encoding: 'utf8' });
+  assert.equal(tree.status, 0, `git enumerates HEAD area files: ${output(tree)}`);
+  const areaFiles = tree.stdout.split(/\r?\n/).filter((rel) => rel.endsWith('.md'));
+  assert.ok(areaFiles.length > 0, 'HEAD bundle carries area detail files');
+  for (const rel of areaFiles) writeFile(path.join(areasDir, path.basename(rel)), headFile(rel));
+  return { root, specsDir, areasDir, outDir: path.join(areasDir, 'reverse-specs'), router, areaFiles };
+}
+
+function writeBarBundle(specsDir) {
+  writeFile(path.join(specsDir, 'constitution.md'), [
+    '# Product Constitution — 00188 bar fixture',
+    '<!-- sdw-constitution:managed -->',
+    '- Updated: 2026-12-18 · Specs folded: 1 · Areas: 1',
+    '', '## Project summary', '', 'Fixture product summary.', '',
+    '## Project architecture', '',
+    '- Binding observable contracts: the batch manifest format stays observable.',
+    '- Current stack choice: Node.js CommonJS modules; this stack is replaceable.', '',
+    '## Areas', '',
+    '### sdw-batch', '',
+    '`sdw-batch` coordinates a queue of specifications by delegating each item to other skills (BAR_AREA_DELEGATION_ONLY).',
+    '- `sdw-batch` never implements, reviews, or commits code itself; implementation,',
+    '  scoring, delivery, review, and shipping stay entirely in other skills.', '',
+    '#### Requirements', '',
+    '- The system shall record each delegated queue outcome.', '',
+    '#### Acceptance criteria', '',
+    '- AC1: The system shall delegate each queue item without implementing it.', '',
+    '<!-- /sdw-constitution:managed -->', ''
+  ].join('\n'));
+}
+
+test('00188 AC1: a prohibition-bearing area generates an authoring-valid reverse-spec that preserves the bar', (t) => {
+  const { root, specsDir, outDir } = makeProject(t, { label: '188-ac1' });
+  writeBarBundle(specsDir);
+
+  const result = runReverse(root);
+  assert.equal(result.status, 0, `reverse-specs must exit 0 on a bar-bearing bundle: ${output(result)}`);
+  const files = assertAllValid(outDir);
+  const batchFiles = files.filter((name) => name.includes('sdw-batch'));
+  assert.equal(batchFiles.length, 1, 'exactly one reverse-spec is generated for the bar-bearing area');
+  const batch = fs.readFileSync(path.join(outDir, batchFiles[0]), 'utf8');
+  assert.ok(batch.includes('BAR_AREA_DELEGATION_ONLY'), 'bar-bearing current-state prose survives into the generated spec');
+  assert.match(batch, /never implements, reviews, or commits/i, 'the Area 1 prohibition is preserved as an acceptance target, not deleted');
+  const validated = validateGenerated(path.join(outDir, batchFiles[0]));
+  assert.equal(validated.status, 0, `the bar-bearing reverse-spec passes validate_spec.cjs --mode=authoring: ${output(validated)}`);
+});
+
+test('00188 AC2: HEAD constitution-only bundle exits 0 with architecture-first authoring-valid specs and honest gaps', (t) => {
+  const p = headConstitutionBundle(t, 'ac2');
+  const inputs = [path.join(p.specsDir, 'constitution.md'), ...p.areaFiles.map((rel) => path.join(p.areasDir, path.basename(rel)))];
+  const before = inputs.map(hashFile);
+  const result = runReverse(p.root, ['--json']);
+  assert.equal(result.status, 0, `reverse-specs exits 0 from the HEAD constitution-only bundle: ${output(result)}`);
+  const parsed = JSON.parse(result.stdout);
+  assert.equal(parsed.code, 0, `JSON result reports code 0: ${result.stdout}`);
+  assert.ok(Array.isArray(parsed.gaps), 'gaps are reported as data rather than hidden');
+  const files = assertAllValid(p.outDir);
+  assert.equal(files.length, p.areaFiles.length + 1, 'one architecture spec plus one spec per HEAD area');
+  assert.equal(files[0], '00001-project-architecture.md', 'the project architecture spec is written first');
+  const areaSlugs = p.areaFiles.map((rel) => path.basename(rel, '.md').replace(/^area-/, ''));
+  for (const slug of areaSlugs) {
+    assert.ok(files.some((name) => name.endsWith(`-${slug}.md`)), `HEAD area ${slug} has its own reverse-spec`);
+  }
+  for (const name of files) {
+    const validated = validateGenerated(path.join(p.outDir, name));
+    assert.equal(validated.status, 0, `${name} passes validate_spec.cjs --mode=authoring: ${output(validated)}`);
+  }
+  inputs.forEach((file, index) => {
+    assert.equal(hashFile(file), before[index], `${path.basename(file)} input is byte-identical after generation`);
+  });
+});
+
+test('00188 AC2 gaps: a broken HEAD area link is reported in JSON and marked in output, not hidden', (t) => {
+  const p = headConstitutionBundle(t, 'ac2-gaps');
+  fs.rmSync(path.join(p.areasDir, 'area-sdw-memory.md'));
+  const result = runReverse(p.root, ['--json']);
+  assert.equal(result.status, 0, `a broken link degrades rather than fails: ${output(result)}`);
+  const parsed = JSON.parse(result.stdout);
+  assert.ok(
+    parsed.gaps.some((gap) => /area-sdw-memory\.md/.test(gap) && /could not be read/.test(gap)),
+    `JSON reports the broken-link gap: ${JSON.stringify(parsed.gaps)}`
+  );
+  assert.match(output(result), /gap:.*area-sdw-memory\.md/, 'the gap is printed, not swallowed');
+  const files = assertAllValid(p.outDir);
+  const memorySpec = files.find((name) => name.endsWith('-sdw-memory.md'));
+  assert.ok(memorySpec, 'the broken area still gets a reverse-spec');
+  const content = fs.readFileSync(path.join(p.outDir, memorySpec), 'utf8');
+  assert.match(content, /Gap:/, 'the generated spec marks the gap');
+  assert.match(content, /could not be read/, 'the generated spec names the unreadable link');
+});
+
+// --- 00188 Task 2: retained provenance / staging semantics + PR fixture ----
+
+test('00188 AC4: generated reverse-specs carry no original spec or registry references and only neutral constitution provenance', (t) => {
+  const { root, specsDir, outDir } = makeProject(t, { label: '188-ac4' });
+  writeBarBundle(specsDir);
+
+  // Plant original specifications, the registry and product code outside the
+  // constitution bundle. Distinctive markers must never reach generated output.
+  writeFile(path.join(specsDir, '00042-sdw-batch-origin.md'), [
+    '---', 'id: "00042"', 'slug: 00042-sdw-batch-origin', 'title: "Batch origin"',
+    'source: github', 'status: implemented', 'specDate: 2026-01-01', '---', '',
+    'ORIGINAL_SPEC_POISON_188'
+  ].join('\n'));
+  writeFile(path.join(specsDir, 'index.specs.md'), '# Specification Index\n\nREGISTRY_POISON_188\n');
+  writeFile(path.join(root, 'src', 'poison.cjs'), '// CODE_POISON_188\n');
+
+  const result = runReverse(root);
+  assert.equal(result.status, 0, `reverse-specs exits 0: ${output(result)}`);
+  const files = assertAllValid(outDir);
+  assert.ok(files.length >= 2, 'the architecture spec and the bar-bearing area spec are generated');
+
+  for (const name of files) {
+    const content = fs.readFileSync(path.join(outDir, name), 'utf8');
+    assert.ok(!/\b\d{5}-[a-z0-9][a-z0-9-]*\.md\b/i.test(content), `${name} carries no original spec filename reference`);
+    assert.ok(!content.includes('index.specs.md'), `${name} carries no registry reference`);
+    for (const poison of ['ORIGINAL_SPEC_POISON_188', 'REGISTRY_POISON_188', 'CODE_POISON_188']) {
+      assert.ok(!content.includes(poison), `${name} carries no original/registry/code content (${poison})`);
+    }
+    assert.ok(
+      content.includes('Provenance: experimentally generated from the Product Constitution.'),
+      `${name} carries the exact neutral constitution provenance line`
+    );
+    const provenanceLines = content.split(/\r?\n/).filter((line) => /provenance|generated from|source file|derived from/i.test(line));
+    assert.ok(provenanceLines.length > 0, `${name} declares its provenance`);
+    for (const line of provenanceLines) {
+      assert.ok(!/\b\d{5}-[a-z0-9-]+\.md\b/i.test(line) && !line.includes('index.specs.md'), `${name} provenance is neutral: ${line}`);
+      assert.ok(!/from `(?:area-|000\d\d-)|from spec /i.test(line), `${name} provenance names no original file: ${line}`);
+    }
+    assert.match(content, /^source: "local"$/m, `${name} frontmatter source is neutral local, not an original spec`);
+  }
+});
+
+test('00188 AC5: a staging validation failure exits 1 and leaves a previous successful output directory intact', (t) => {
+  const { root, specsDir, areasDir, outDir } = makeProject(t, { label: '188-ac5' });
+  writeBarBundle(specsDir);
+
+  // First run succeeds from the prohibition-bearing bundle.
+  let result = runReverse(root);
+  assert.equal(result.status, 0, `first run exits 0: ${output(result)}`);
+  const firstFiles = assertAllValid(outDir);
+  const before = new Map(firstFiles.map((name) => [name, hashFile(path.join(outDir, name))]));
+
+  // Replace the router with a bundle whose generated spec fails authoring
+  // validation (an area with no usable prose or detail gives an empty human
+  // area). This drives the staging validation failure path, not the fence.
+  writeFile(path.join(specsDir, 'constitution.md'), [
+    '# Product Constitution — 00188 invalid staging fixture',
+    '<!-- sdw-constitution:managed -->',
+    '- Updated: 2026-12-18 · Specs folded: 1 · Areas: 1',
+    '', '## Project summary', '', 'Fixture product summary.', '',
+    '## Areas', '',
+    '### gamma-area', '',
+    '[details](constitution/area-gamma-area.md)', '',
+    '<!-- /sdw-constitution:managed -->', ''
+  ].join('\n'));
+  writeFile(path.join(areasDir, 'area-gamma-area.md'), [
+    '# Area — gamma-area',
+    '<!-- sdw-constitution:managed area:gamma-area -->',
+    '## Current state', '',
+    '## Delivered features', '',
+    '| Prefix | Feature |', '|---|---|', '| 00001 | Gamma |',
+    '<!-- /sdw-constitution:managed -->', ''
+  ].join('\n'));
+
+  // --force is required to enter generation; otherwise the non-empty output
+  // fence would refuse for a different reason.
+  result = runReverse(root, ['--force']);
+  assert.equal(result.status, 1, `staging validation failure exits 1: ${output(result)}`);
+  assert.match(output(result), /failed authoring validation/, 'the CLI names the authoring validation failure');
+  assert.match(output(result), /previous output left intact/, 'the CLI confirms the previous output is preserved');
+
+  assert.deepEqual(listOut(outDir), firstFiles, 'the previous output file set is intact');
+  for (const [name, hash] of before) {
+    assert.equal(hashFile(path.join(outDir, name)), hash, `${name} is byte-identical after the failed run`);
+  }
+  assert.ok(
+    !fs.readdirSync(areasDir).some((n) => n.startsWith('.reverse-specs-')),
+    'no staging or backup directory remains after the failure'
+  );
+});
+
+test('00188 AC6: prohibition-bearing fixtures survive generation end to end on Node 22', (t) => {
+  assert.match(process.version, /^v22\./, `the regression suite must run on Node 22 (got ${process.version})`);
+
+  const variants = [
+    { word: 'never', bar: '`sdw-batch` never implements, reviews, or commits code itself; implementation stays in other skills.' },
+    { word: 'must not', bar: '`sdw-batch` must not implement, review, or commit code itself; they stay in other skills.' },
+    { word: 'shall not', bar: '`sdw-batch` shall not implement, review, or commit code itself; they stay in other skills.' },
+    { word: 'do not', bar: '`sdw-batch` do not implement, review, or commit code itself; they stay in other skills.' }
+  ];
+  for (const variant of variants) {
+    const label = `188-ac6-${variant.word.replace(/\s+/g, '')}`;
+    const { root, specsDir, outDir } = makeProject(t, { label });
+    writeFile(path.join(specsDir, 'constitution.md'), [
+      '# Product Constitution — 00188 prohibition variant fixture',
+      '<!-- sdw-constitution:managed -->',
+      '- Updated: 2026-12-18 · Specs folded: 1 · Areas: 1',
+      '', '## Project summary', '', 'Fixture product summary.', '',
+      '## Project architecture', '',
+      '- Binding observable contracts: the batch manifest format stays observable.',
+      '- Current stack choice: Node.js CommonJS modules; this stack is replaceable.', '',
+      '## Areas', '',
+      '### sdw-batch', '',
+      '`sdw-batch` delegates each queue item to other skills (BAR_188_AC6).',
+      variant.bar, '',
+      '#### Requirements', '',
+      '- The system shall record each delegated queue outcome.', '',
+      '#### Acceptance criteria', '',
+      '- AC1: The system shall delegate each queue item without implementing it.', '',
+      '<!-- /sdw-constitution:managed -->', ''
+    ].join('\n'));
+
+    const result = runReverse(root);
+    assert.equal(result.status, 0, `reverse-specs exits 0 for the "${variant.word}" bar: ${output(result)}`);
+    const files = assertAllValid(outDir);
+    const batchFile = files.find((name) => name.includes('sdw-batch'));
+    assert.ok(batchFile, `a reverse-spec exists for the "${variant.word}" fixture`);
+    const content = fs.readFileSync(path.join(outDir, batchFile), 'utf8');
+    assert.ok(content.includes('BAR_188_AC6'), `"${variant.word}" fixture detail survives end to end`);
+    assert.match(content, /implements?, reviews?, or commits?/i, `"${variant.word}" bar is preserved in generated output`);
+    const validated = validateGenerated(path.join(outDir, batchFile));
+    assert.equal(validated.status, 0, `generated spec passes authoring validation for "${variant.word}": ${output(validated)}`);
+  }
+});
diff --git a/tests/sdw_spec_dual_layer_areas.test.cjs b/tests/sdw_spec_dual_layer_areas.test.cjs
index b1cbf8d..e03003e 100644
--- a/tests/sdw_spec_dual_layer_areas.test.cjs
+++ b/tests/sdw_spec_dual_layer_areas.test.cjs
@@ -9,8 +9,10 @@ const assert = require('node:assert/strict');
 const fs = require('node:fs');
 const os = require('node:os');
 const path = require('node:path');
+const { spawnSync } = require('node:child_process');
 
 const validateSpec = require('../skills/sdw-spec/scripts/validate_spec.cjs');
+const VALIDATOR_CLI = path.join(__dirname, '..', 'skills', 'sdw-spec', 'scripts', 'validate_spec.cjs');
 const { validate, dualLayerFindings } = validateSpec;
 const creator = require('../skills/sdw-spec/scripts/spec_creator.cjs');
 const { canonicalSpec } = require('./fixtures/canonical_spec.cjs');
@@ -186,6 +188,34 @@ test('canonical format: human prohibition contradicted by a plan step surfaces a
   );
 });
 
+// 00188 AC3: the detector must keep protecting hand-authored specs even while
+// generated output is taught to avoid the lexical collision. The control
+// proves the failure is caused by the conflict, not by a malformed fixture.
+test('00188 AC3: a genuine Area 1 prohibition contradicted by an Area 2 step still fails validation and exits non-zero', (t) => {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-188-genuine-conflict-'));
+  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
+
+  const control = canonicalWellFormed();
+  assert.equal(validate(control, { mode: 'authoring' }).ok, true, 'the control spec has no structural findings');
+  const conflicted = control
+    .replace('Out of scope: forced migration of existing specs.', 'Out of scope: batch rewrite of all existing specs is forbidden.')
+    .replace('2. Enforce per-area required content in validate_spec.cjs.', '2. Batch-rewrite every existing spec to canonical in place.');
+  assert.notEqual(conflicted, control, 'the conflict fixture changes only the prohibition and the affirmative step');
+
+  const file = path.join(root, '00188-genuine-conflict.md');
+  fs.writeFileSync(file, conflicted, 'utf8');
+  const env = { ...process.env };
+  delete env.NODE_TEST_CONTEXT;
+  const proc = spawnSync(process.execPath, [VALIDATOR_CLI, '--mode=authoring', file], { cwd: root, encoding: 'utf8', env });
+  const output = `${proc.stdout || ''}${proc.stderr || ''}`;
+  assert.equal(proc.status, 1, `a genuine area conflict exits non-zero: ${output}`);
+  assert.match(output, /area-conflict|Area 1\/Area 2 conflict/, 'the CLI names the area-conflict defect');
+
+  const res = validate(conflicted, { mode: 'authoring' });
+  assert.equal(res.ok, false, 'the genuine conflict still fails authoring validation (exact fallback false)');
+  assert.ok(res.errors.some((e) => e.code === 'area-conflict'), `expected the exact area-conflict code, got: ${JSON.stringify(res.errors)}`);
+});
+
 test('canonical scaffold producer: new-spec scaffolding emits the full title H1, human prose, and one Implementation Plan area', () => {
   const title = 'Canonical area scaffold';
   const content = creator.synthesizeCanonicalSpec({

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
- Recorded gate: status passed; scope affected; selected suites ; total tests 164; duration 151166 ms.
- Do not rerun the full test suite. You may run affected or targeted suites only.
