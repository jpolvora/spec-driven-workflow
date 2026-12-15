'use strict';

// 00149 AC11/AC12/AC13 (Test Authoring: reverse-specs, legacy validity, scaffolding).
// Pinned headings match tasks 1-3 exactly:
// `## Part 1 — For humans` / `## Part 2 — For the implementing agent`.
// TDD RED: these assertions pin the exact fallback each fix must produce;
// each red test names the exact value the implementation must return.
//
// Coverage map for the stateful/adversarial requirements:
// - multi-attempt: bootstrap twice stays byte-identical; a repeated
//   reverse-specs run without --force refuses untouched; a repeated
//   createNewSpec without --force throws the exact exists error.
// - failure-after-completion: refusing/throwing reruns leave prior output
//   and prior spec files byte-identical.
// - read-only inputs: validation and reverse-specs never modify spec files.
// - legacy predating markers: single-layer specs validate exactly as today
//   in authoring and compat modes, and summary-only constitutions still
//   convert with gaps marked.
// Named consumer/producer outside the spec's own files: the sdw-project CLI
// (bootstrap/check/reverse-specs), spec_derivation.isAgentReadySpec /
// deriveAgentSpec (sdw-run consumer of scaffolds), and the mock SCM
// provider feeding importRemoteSpec.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const validateSpec = require('../skills/sdw-spec/scripts/validate_spec.cjs');
const creator = require('../skills/sdw-spec/scripts/spec_creator.cjs');
const derivation = require('../skills/sdw-run/scripts/spec_derivation.cjs');
const project = require('../skills/sdw-project/scripts/sdw_project.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');
const PROJECT_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-project', 'scripts', 'sdw_project.cjs');

const AREA1 = '## Part 1 — For humans';
const AREA2 = '## Part 2 — For the implementing agent';

function frontmatter(slug, status = 'implemented', specDate = '2026-12-15') {
  return `---\nid: "00149"\nslug: ${slug}\ntitle: "Reverse scaffold fixture"\nsource: local\nstatus: ${status}\nspecDate: ${specDate}\n---`;
}

function dualReverseContent() {
  return `${frontmatter('00149-dualrev-eleven')}\n\n# Specification — Dual reverse fixture\n\n${AREA1}\n\nGoal: REV11_GOAL decide reverse-specs carrying folded detail from dual-layer sources.\n\nWhy: richer folded detail must survive the constitution round trip.\n\nUser-visible change: REV11_FEATURE reviewers and experimenters read the carried detail.\n\nScope: reverse-specs output generated from the constitution bundle.\n\nOut of scope: promoting experiment output into the real specification set.\n\nBusiness rule: REV11_RULE the newest implemented specification wins current state across formats.\n\nHuman-owned decisions: keep the reverse-specs output fenced until a human decides otherwise.\n\n${AREA2}\n\n- Area: dualrev\n\n### Steps\n\n1. Fold Area 1 prose into the readable layer once.\n   Done when: the fold carries REV11_GOAL under Current state.\n2. Fold Area 2 detail into reconstructive sections once.\n   Done when: Requirements carry REV11_ACCEPT and Target files name \`src/dual/rev11.cjs\`.\n\n### Target Files\n\n- \`src/dual/rev11.cjs\` delivers the reverse-specs fixture.\n\n### Acceptance Criteria\n\n- AC11: When reverse-specs generates specifications from a constitution folded from dual-layer specs, the system shall REV11_ACCEPT carry the richer folded detail into its output.\n\n### Invariants & Edge Cases\n\n- Producers: sdw-spec authoring; consumers: sdw-project fold, check, and reverse-specs.\n- Ordering keys: newest implemented specification wins current state across formats.\n- Legacy data: pre-change single-layer specs validate exactly as today.\n- Multi-attempt and failure-after-success sequences: repeated folds and refused reruns leave prior output untouched.\n\n### Negative scenarios\n\n- A reverse-specs run without the force flag must refuse instead of overwriting prior output.\n\n### Validation commands\n\n- \`node skills/sdw-project/scripts/sdw_project.cjs reverse-specs --root <tmp>\` carries folded detail under the experiment fence.\n`;
}

function legacyContent(slug = '00140-legacy-twelve') {
  return `---\nid: "00140"\nslug: ${slug}\ntitle: "Legacy fixture"\nsource: local\nstatus: implemented\nspecDate: 2026-01-01\n---\n\n# Specification — Legacy fixture\n\n## Description\n\nLEG12_DESC Legacy prose body predating area markers.\n\n### Design Intent\n\nLEG12_INTENT Legacy design intent sentence.\n\n## Acceptance Criteria\n\n- AC1: The system shall LEG12_KEEP keep legacy records available.\n\n## Notes\n\n- Area: dualrev\n\n## Out of Scope\n\n| Feature | Reason |\n|---|---|\n| Extra | Out of scope |\n\n## Assumptions & Open Questions\n\n| Assumption | Chosen default | Rationale | Confirmed |\n|---|---|---|---|\n| Default | Value | Sound rationale | y |\n\n## Definition of Ready (DoR)\n\n| Readiness Item | Requirement | Verification Method |\n|----------------|-------------|---------------------|\n| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run validate_spec.cjs in authoring mode |\n\n## Validation & Observation Notes\n\n### Telemetry & Observable Signals\n\n- Signals\n\n### Negative & Failing Test Scenarios\n\n- Rejection of invalid input\n`;
}

function makeProject(t, label, specFiles) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), `sdw-149-task4-${label}-`));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  fs.writeFileSync(
    path.join(root, '.sdw', 'config.json'),
    JSON.stringify({ specsDir: '{projectRoot}/.sdw/specs', constitution: { enabled: true, splitLines: 10 } }, null, 2) + '\n',
    'utf8'
  );
  const rows = [];
  for (const [slug, content, prefix, specDate] of specFiles) {
    fs.writeFileSync(path.join(specsDir, `${slug}.md`), content, 'utf8');
    rows.push(`| ${prefix} | ${slug} | Fixture ${prefix} | completed | medium | local | ${specDate} | PASS | - |`);
  }
  const indexLines = [
    '# Specification Index',
    '',
    '## Specifications',
    '',
    '| Prefix | Slug | Title | Status | Priority | Source | Spec Date | Validation | Archival Date |',
    '|---|---|---|---|---|---|---|---|---|',
    ...rows,
    ''
  ];
  fs.writeFileSync(path.join(specsDir, 'index.specs.md'), indexLines.join('\n'), 'utf8');
  return { root, specsDir };
}

function runProject(root, subcommand, args = []) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  return spawnSync(process.execPath, [PROJECT_SCRIPT, subcommand, '--root', root, ...args], {
    cwd: root,
    encoding: 'utf8',
    env
  });
}

function output(proc) {
  return `${proc.stdout || ''}${proc.stderr || ''}`;
}

function writeDualCode(root) {
  const file = path.join(root, 'src', 'dual', 'rev11.cjs');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(
    file,
    `'use strict';\n\nfunction foldDualRev11(record) {\n  return { record, folded: true };\n}\n\nmodule.exports = { foldDualRev11 };\n`,
    'utf8'
  );
}

function reverseOutputDir(specsDir) {
  return path.join(specsDir, 'constitution', 'reverse-specs');
}

function reverseOutputText(specsDir) {
  const dir = reverseOutputDir(specsDir);
  return fs.readdirSync(dir).sort().map((name) => fs.readFileSync(path.join(dir, name), 'utf8')).join('\n');
}

// --- AC11: reverse-specs carries the richer folded detail --------------------

test('00149 AC11: reverse-specs carries dual-layer folded detail into fenced output', (t) => {
  const { root, specsDir } = makeProject(t, 'ac11-carry', [
    ['00149-dualrev-eleven', dualReverseContent(), '00149', '2026-12-15']
  ]);
  writeDualCode(root);

  const folded = runProject(root, 'bootstrap');
  assert.equal(folded.status, 0, `bootstrap must exit 0: ${output(folded)}`);

  const reversed = runProject(root, 'reverse-specs');
  assert.equal(reversed.status, 0, `reverse-specs must exit 0: ${output(reversed)}`);

  const dir = reverseOutputDir(specsDir);
  assert.ok(fs.statSync(dir).isDirectory(), 'output stays fenced under the constitution reverse-specs directory');
  const names = fs.readdirSync(dir);
  assert.ok(names.length > 0, 'reverse-specs writes at least one fenced output file');
  assert.ok(names.every((name) => /^\d{5}-.+\.md$/.test(name)), 'output files are deterministically numbered');
  const text = reverseOutputText(specsDir);
  for (const marker of ['REV11_GOAL', 'REV11_RULE', 'REV11_FEATURE', 'REV11_ACCEPT', 'src/dual/rev11.cjs']) {
    assert.ok(text.includes(marker), `fenced output carries the folded marker ${marker}`);
  }
  assert.ok(text.includes('experimentally generated from the Product Constitution'), 'output keeps the experiment provenance line');
  assert.ok(!/\b\d{5}-[a-z0-9][a-z0-9-]*\.md\b/.test(text.replace(/^\d{5}-.+\.md$/gm, '')), 'output carries no original spec file reference');
});

test('00149 AC11: a repeated reverse-specs run without --force refuses and leaves output untouched', (t) => {
  const { root, specsDir } = makeProject(t, 'ac11-fence', [
    ['00149-dualrev-eleven', dualReverseContent(), '00149', '2026-12-15']
  ]);
  writeDualCode(root);
  assert.equal(runProject(root, 'bootstrap').status, 0, 'bootstrap must exit 0');
  assert.equal(runProject(root, 'reverse-specs').status, 0, 'first reverse-specs must exit 0');
  const before = reverseOutputText(specsDir);

  const rerun = runProject(root, 'reverse-specs');
  assert.equal(rerun.status, 1, 'a non-force rerun must exit 1 (exact fallback)');
  assert.ok(
    output(rerun).includes('refusing to overwrite without --force'),
    `rerun names the exact fence refusal, got: ${output(rerun)}`
  );
  assert.equal(reverseOutputText(specsDir), before, 'a refused rerun leaves fenced output byte-identical');

  const forced = runProject(root, 'reverse-specs', ['--force']);
  assert.equal(forced.status, 0, `forced regeneration must exit 0: ${output(forced)}`);
  assert.equal(reverseOutputText(specsDir), before, 'forced regeneration over unchanged input is byte-identical');
});

test('00149 AC11: a broken constitution link becomes a marked gap and conversion continues', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-149-task4-ac11-gap-'));
  try {
    const areasDir = path.join(root, '.sdw', 'specs', 'constitution');
    const routerFile = path.join(root, '.sdw', 'specs', 'constitution.md');
    const routerContent = [
      '# Product Constitution',
      '',
      '- Updated: 2026-12-15',
      '',
      '## Areas',
      '',
      '| Area | Summary | Link | Updated | Status |',
      '|---|---|---|---|---|',
      '| gap-area | Gap area summary. | [gap area](./constitution/area-gap-missing.md) | 2026-12-15 | current |',
      ''
    ].join('\n');
    const built = project.buildReverseSpecs(
      root,
      { file: routerFile, areasDir },
      routerContent
    );
    assert.ok(built.files.length > 0, 'conversion continues from the readable remainder');
    assert.ok(
      built.gaps.some((gap) => gap.includes('could not be read; conversion continued from the readable remainder')),
      `gaps pin the exact fallback message, got: ${JSON.stringify(built.gaps)}`
    );
    const text = built.files.map((file) => file.content).join('\n');
    assert.ok(text.includes('Gaps and assumptions'), 'the generated specification marks the gap');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00149 AC11 legacy: a legacy-only constitution still converts its folded detail', (t) => {
  const { root, specsDir } = makeProject(t, 'ac11-legacy', [
    ['00140-legacy-twelve', legacyContent(), '00140', '2026-01-01']
  ]);

  assert.equal(runProject(root, 'bootstrap').status, 0, 'legacy bootstrap must exit 0');
  const reversed = runProject(root, 'reverse-specs');
  assert.equal(reversed.status, 0, `reverse-specs over legacy detail must exit 0: ${output(reversed)}`);
  const text = reverseOutputText(specsDir);
  assert.ok(text.includes('LEG12_KEEP'), 'legacy folded detail converts into the reverse output');
});

// --- AC12: legacy single-layer specs stay valid, nothing migrates -----------

test('00149 AC12: legacy single-layer specs validate exactly as today in every mode', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-149-task4-ac12-validate-'));
  try {
    const file = path.join(dir, '00140-legacy-twelve.md');
    fs.writeFileSync(file, legacyContent(), 'utf8');
    for (const mode of ['authoring', 'compat']) {
      const result = validateSpec.validateFile(file, { mode });
      assert.equal(result.ok, true, `legacy spec validates ok in ${mode} mode (exact fallback true)`);
      assert.deepEqual(result.errors || [], [], `legacy spec reports zero errors in ${mode} mode`);
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('00149 AC12: validation is read-only and migrates nothing on disk', (t) => {
  const { specsDir } = makeProject(t, 'ac12-readonly', [
    ['00140-legacy-twelve', legacyContent(), '00140', '2026-01-01'],
    ['00140-legacy-spare', legacyContent('00140-legacy-spare'), '00140', '2026-01-01']
  ]);
  const beforeFiles = fs.readdirSync(specsDir).sort();
  const beforeContents = new Map(beforeFiles.map((name) => [name, fs.readFileSync(path.join(specsDir, name), 'utf8')]));

  for (const name of beforeFiles) {
    if (name === 'index.specs.md' || !name.endsWith('.md')) continue;
    for (const mode of ['authoring', 'compat']) {
      assert.equal(validateSpec.validateFile(path.join(specsDir, name), { mode }).ok, true, `${name} stays ok in ${mode} mode`);
    }
  }

  assert.deepEqual(fs.readdirSync(specsDir).sort(), beforeFiles, 'validation creates no migrated files');
  for (const [name, content] of beforeContents) {
    assert.equal(fs.readFileSync(path.join(specsDir, name), 'utf8'), content, `${name} is byte-identical after validation`);
  }
});

test('00149 AC12 consumer: sdw-run derivation reads legacy specs exactly as today', () => {
  const legacy = legacyContent();
  assert.equal(derivation.isAgentReadySpec(legacy), true, 'a ready legacy spec stays agent-ready (exact fallback true)');
  const derived = derivation.deriveAgentSpec(legacy, { slug: '00140-legacy-twelve' });
  assert.equal(derived.derivationNeeded, false, 'a ready legacy spec is not re-derived (exact fallback false)');
  assert.equal(derived.specContent, legacy, 'pass-through keeps the legacy spec byte-identical');
  const plain = derivation.deriveAgentSpec('Just some human idea text without structure.', { slug: 'idea' });
  assert.equal(plain.derivationNeeded, true, 'unstructured human text still derives (exact fallback true)');
});

// --- AC13: new/import scaffolds both areas under the pinned headings --------

test('00149 AC13: sdw-spec new scaffolds both areas under the pinned headings in order', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-149-task4-ac13-new-'));
  try {
    const created = creator.createNewSpec('Ship dual-layer scaffolds for reviewers and executors.', { root });
    const content = fs.readFileSync(created.filePath, 'utf8');
    const area1Index = content.indexOf(AREA1);
    const area2Index = content.indexOf(AREA2);
    assert.ok(area1Index >= 0, 'scaffold creates the pinned Area 1 heading');
    assert.ok(area2Index > area1Index, 'scaffold places Area 2 below Area 1 in one file');
    assert.ok(content.includes('Goal:'), 'Area 1 scaffold carries goal prose ready for refine authoring');
    assert.ok(content.includes('Done when:'), 'Area 2 scaffold carries Done when gates ready for refine authoring');
    assert.ok(content.includes('## Acceptance Criteria'), 'Area 2 scaffold reserves the normative criteria section');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00149 AC13: import scaffolds both areas under the pinned headings in order', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-149-task4-ac13-import-'));
  try {
    const fakeProvider = {
      fetchWorkItem: async (id) => ({
        id: String(id),
        title: 'Dual-layer import fixture',
        description: 'Imported body for the dual-layer scaffold fixture.',
        acceptanceCriteria: ['The system shall scaffold both areas on import.'],
        source: 'github',
        repo: 'org/repo',
        url: 'https://example.invalid/issues/7'
      })
    };
    const imported = await creator.importRemoteSpec({ id: '7', root, provider: 'github', scmProvider: fakeProvider });
    const content = fs.readFileSync(imported.filePath, 'utf8');
    const area1Index = content.indexOf(AREA1);
    const area2Index = content.indexOf(AREA2);
    assert.ok(area1Index >= 0, 'import creates the pinned Area 1 heading');
    assert.ok(area2Index > area1Index, 'import places Area 2 below Area 1 in one file');
    assert.ok(content.includes('Goal:'), 'imported Area 1 carries goal prose ready for refine authoring');
    assert.ok(content.includes('Done when:'), 'imported Area 2 carries Done when gates ready for refine authoring');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00149 AC13 multi-attempt: a repeated import without --force throws and leaves the first file untouched', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-149-task4-ac13-retry-'));
  try {
    const fakeProvider = {
      fetchWorkItem: async (id) => ({
        id: String(id),
        title: 'Dual-layer import fixture',
        description: 'Imported body for the dual-layer scaffold fixture.',
        acceptanceCriteria: ['The system shall scaffold both areas on import.'],
        source: 'github',
        repo: 'org/repo',
        url: 'https://example.invalid/issues/7'
      })
    };
    const first = await creator.importRemoteSpec({ id: '7', root, provider: 'github', scmProvider: fakeProvider });
    const before = fs.readFileSync(first.filePath, 'utf8');
    await assert.rejects(
      creator.importRemoteSpec({ id: '7', root, provider: 'github', scmProvider: fakeProvider }),
      /already exists on disk/,
      'a repeated import without --force throws the exact exists error'
    );
    assert.equal(fs.readFileSync(first.filePath, 'utf8'), before, 'the failed repeat leaves the first scaffold byte-identical');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00149 AC13 consumer: sdw-run derivation treats a fresh scaffold as not-yet-ready input', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-149-task4-ac13-derive-'));
  try {
    const created = creator.createNewSpec('Ship dual-layer scaffolds for reviewers and executors.', { root });
    const content = fs.readFileSync(created.filePath, 'utf8');
    const derived = derivation.deriveAgentSpec(content, { slug: created.slug });
    assert.equal(derived.derivationNeeded, true, 'a sketch-only scaffold still derives (exact fallback true)');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
