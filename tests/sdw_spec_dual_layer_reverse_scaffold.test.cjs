'use strict';

// 00166 canonical reverse-specs, pre-change validation, and scaffold contract.
// Reverse-specs emits the canonical specification shape and is validator-gated;
// pre-change specifications fail closed until explicitly rewritten; new/import
// scaffolds open with the full title H1, human prose, and ## Implementation Plan.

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
const PLAN = '## Implementation Plan';
const RETIRED = ['## Part 1 — For humans', '## Part 2 — For the implementing agent'];
const REWRITE = /rewrite the spec using the dual-layer spec format/;

function frontmatter(slug, title = 'Canonical fixture', status = 'implemented', specDate = '2026-12-15') {
  return `---\nid: "00166"\nslug: ${slug}\ntitle: ${JSON.stringify(title)}\nsource: local\nstatus: ${status}\nspecDate: ${specDate}\n---`;
}

function legacyContent(slug = '00140-legacy-twelve') {
  return `${frontmatter(slug, 'Legacy fixture')}\n\n# Specification — Legacy fixture\n\n## Description\n\nLEG12_DESC Legacy prose body predating the canonical format.\n\n### Design Intent\n\nLEG12_INTENT Legacy design intent sentence.\n\n## Acceptance Criteria\n\n- AC1: The system shall LEG12_KEEP keep legacy records available.\n\n## Definition of Ready (DoR)\n\n| Readiness Item | Requirement | Verification Method |\n|----------------|-------------|---------------------|\n| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run validate_spec.cjs in authoring mode |\n`;
}

function makeProject(t, label) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), `sdw-00166-task4-${label}-`));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  fs.writeFileSync(
    path.join(root, '.sdw', 'config.json'),
    JSON.stringify({ specsDir: '{projectRoot}/.sdw/specs', constitution: { enabled: true, splitLines: 10 } }, null, 2) + '\n',
    'utf8'
  );
  return { root, specsDir, outDir: path.join(specsDir, 'constitution', 'reverse-specs'), router: path.join(specsDir, 'constitution.md') };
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

function reverseOutputText(outDir) {
  return fs.readdirSync(outDir).sort().map((name) => fs.readFileSync(path.join(outDir, name), 'utf8')).join('\n');
}

function writeReverseBundle(p) {
  fs.writeFileSync(p.router, [
    '# Product Constitution — 00166 reverse fixture',
    '<!-- sdw-constitution:managed -->',
    '- Updated: 2026-12-15 · Specs folded: 1 · Areas: 1',
    '', '## Project summary', '', 'Fixture product summary.', '',
    '## Project architecture', '',
    '- Binding observable contracts: CLI surface and exit codes stay observable.',
    '- Current stack choice: Node.js CommonJS modules; this stack is replaceable.', '',
    '## Areas', '',
    '### dualrev', '',
    'REV11_GOAL reviewers read the reversed current state for dualrev.',
    'REV11_FEATURE reverse-specs carries the agent-authored area detail.',
    'Business rule: REV11_RULE the newest implemented specification wins current state.',
    '', '#### Requirements', '',
    '- REV11_ACCEPT the reverse specification carries the authored acceptance criteria.', '',
    '#### Acceptance criteria', '',
    '- AC1: The system shall REV11_ACCEPT carry the authored detail into reverse output.', '',
    '#### Target files', '',
    '- `src/dual/rev11.cjs`', '',
    '<!-- /sdw-constitution:managed -->', ''
  ].join('\n'), 'utf8');
  const areaDir = path.join(p.specsDir, 'constitution');
  fs.mkdirSync(areaDir, { recursive: true });
  fs.writeFileSync(path.join(areaDir, 'area-dualrev.md'), [
    '# Area — dualrev',
    '<!-- sdw-constitution:managed area:dualrev -->',
    '## Current state',
    '',
    '<!-- sdw-constitution:agent-state area:dualrev -->',
    'REV11_GOAL reviewers read the reversed current state for dualrev.',
    '',
    '## Business rules',
    '',
    '- REV11_RULE the newest implemented specification wins current state.',
    '',
    '## Features / behavior',
    '',
    '- REV11_FEATURE reverse-specs carries the agent-authored area detail.',
    '',
    '## Target files',
    '',
    '- `src/dual/rev11.cjs`',
    '',
    '<!-- /sdw-constitution:agent-state -->',
    '## Delivered features',
    '',
    '| Prefix | Feature |',
    '|---|---|',
    '| 00166 | Canonical reverse fixture |',
    '<!-- /sdw-constitution:managed -->', ''
  ].join('\n'), 'utf8');
}

// --- reverse-specs: fenced canonical output from the constitution bundle ----

test('canonical reverse-specs: carries constitution-authored detail into fenced canonical output', (t) => {
  const p = makeProject(t, 'reverse-carry');
  writeReverseBundle(p);

  const reversed = runProject(p.root, 'reverse-specs');
  assert.equal(reversed.status, 0, `reverse-specs must exit 0: ${output(reversed)}`);

  assert.ok(fs.statSync(p.outDir).isDirectory(), 'output stays fenced under the constitution reverse-specs directory');
  const names = fs.readdirSync(p.outDir);
  assert.ok(names.length > 0, 'reverse-specs writes at least one fenced output file');
  assert.ok(names.every((name) => /^\d{5}-.+\.md$/.test(name)), 'output files are deterministically numbered');
  const text = reverseOutputText(p.outDir);
  for (const marker of ['REV11_GOAL', 'REV11_RULE', 'REV11_FEATURE', 'REV11_ACCEPT', 'src/dual/rev11.cjs']) {
    assert.ok(text.includes(marker), `fenced output carries the authored marker ${marker}`);
  }
  assert.ok(text.includes('experimentally generated from the Product Constitution'), 'output keeps the experiment provenance line');
  assert.ok(!/\b\d{5}-[a-z0-9][a-z0-9-]*\.md\b/.test(text.replace(/^\d{5}-.+\.md$/gm, '')), 'output carries no original spec file reference');

  for (const name of names) {
    const file = path.join(p.outDir, name);
    const result = validateSpec.validateFile(file, { mode: 'authoring' });
    assert.equal(result.ok, true, `${name} must pass authoring validation: ${JSON.stringify(result.errors)}`);
    const content = fs.readFileSync(file, 'utf8');
    assert.ok(content.includes(PLAN), `${name} carries ${PLAN}`);
    for (const heading of RETIRED) {
      assert.ok(!content.includes(heading), `${name} must not carry retired heading ${heading}`);
    }
  }
});

test('canonical reverse-specs: a repeated run without --force refuses and leaves output untouched', (t) => {
  const p = makeProject(t, 'reverse-fence');
  writeReverseBundle(p);
  assert.equal(runProject(p.root, 'reverse-specs').status, 0, 'first reverse-specs must exit 0');
  const before = reverseOutputText(p.outDir);

  const rerun = runProject(p.root, 'reverse-specs');
  assert.equal(rerun.status, 1, 'a non-force rerun must exit 1 (exact fallback)');
  assert.ok(
    output(rerun).includes('refusing to overwrite without --force'),
    `rerun names the exact fence refusal, got: ${output(rerun)}`
  );
  assert.equal(reverseOutputText(p.outDir), before, 'a refused rerun leaves fenced output byte-identical');

  const forced = runProject(p.root, 'reverse-specs', ['--force']);
  assert.equal(forced.status, 0, `forced regeneration must exit 0: ${output(forced)}`);
  assert.equal(reverseOutputText(p.outDir), before, 'forced regeneration over unchanged input is byte-identical');
});

test('canonical reverse-specs: a broken constitution link becomes a marked gap and conversion continues', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00166-reverse-gap-'));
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

// --- canonical validation: pre-change specs fail closed, nothing migrates --

test('canonical validation: pre-change single-layer specs fail closed in every mode', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00166-validate-'));
  try {
    const file = path.join(dir, '00140-legacy-twelve.md');
    fs.writeFileSync(file, legacyContent(), 'utf8');
    for (const mode of ['authoring', 'compat']) {
      const result = validateSpec.validateFile(file, { mode });
      assert.equal(result.ok, false, `pre-change spec fails ${mode} mode`);
      assert.ok(
        result.errors.some((e) => e.code === 'title-mismatch' || e.code === 'plan-missing' || e.code === 'title-missing'),
        `pre-change spec reports canonical-format findings in ${mode} mode: ${JSON.stringify(result.errors)}`
      );
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('canonical validation: validation is read-only and migrates nothing on disk', (t) => {
  const { specsDir } = makeProject(t, 'readonly');
  fs.writeFileSync(path.join(specsDir, '00140-legacy-twelve.md'), legacyContent(), 'utf8');
  fs.writeFileSync(path.join(specsDir, '00140-legacy-spare.md'), legacyContent('00140-legacy-spare'), 'utf8');
  const beforeFiles = fs.readdirSync(specsDir).sort();
  const beforeContents = new Map(beforeFiles.map((name) => [name, fs.readFileSync(path.join(specsDir, name), 'utf8')]));

  for (const name of beforeFiles) {
    if (!name.endsWith('.md')) continue;
    for (const mode of ['authoring', 'compat']) {
      assert.equal(validateSpec.validateFile(path.join(specsDir, name), { mode }).ok, false, `${name} fails closed in ${mode} mode`);
    }
  }

  assert.deepEqual(fs.readdirSync(specsDir).sort(), beforeFiles, 'validation creates no migrated files');
  for (const [name, content] of beforeContents) {
    assert.equal(fs.readFileSync(path.join(specsDir, name), 'utf8'), content, `${name} is byte-identical after validation`);
  }
});

test('canonical consumer: sdw-run derivation rejects pre-change specs with the rewrite instruction', () => {
  const legacy = legacyContent();
  assert.equal(derivation.isAgentReadySpec(legacy), false, 'a pre-change spec is not agent-ready');
  assert.throws(
    () => derivation.deriveAgentSpec(legacy, { slug: '00140-legacy-twelve' }),
    REWRITE,
    'pre-change spec fails closed with the rewrite instruction'
  );
  assert.throws(
    () => derivation.deriveAgentSpec('Just some human idea text without structure.', { slug: 'idea' }),
    REWRITE,
    'unstructured human text is rejected instead of synthesized'
  );
});

// --- canonical scaffolds: new and import -----------------------------------

test('canonical scaffold: sdw-spec new emits the full title H1, human prose, and ## Implementation Plan', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00166-scaffold-new-'));
  try {
    const input = 'Ship canonical scaffolds for reviewers and executors.';
    const created = creator.createNewSpec(input, { root });
    const content = fs.readFileSync(created.filePath, 'utf8');
    const h1Index = content.indexOf(`# ${created.title}`);
    const planIndex = content.indexOf(PLAN);
    assert.ok(h1Index >= 0, 'scaffold creates the full title H1');
    assert.ok(planIndex > h1Index, 'scaffold places ## Implementation Plan below the H1 in one file');
    assert.ok(content.includes('Goal:'), 'human prose follows the H1 ready for refine authoring');
    assert.ok(content.includes('Done when:'), 'plan scaffold carries Done when gates ready for refine authoring');
    assert.ok(content.includes('## Acceptance Criteria'), 'plan scaffold reserves the normative criteria section');
    for (const heading of RETIRED) {
      assert.ok(!content.includes(heading), `scaffold must not carry retired heading ${heading}`);
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('canonical scaffold: import emits the full title H1, human prose, and ## Implementation Plan', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00166-scaffold-import-'));
  try {
    const fakeProvider = {
      fetchWorkItem: async (id) => ({
        id: String(id),
        title: 'Canonical import fixture',
        description: 'Imported body for the canonical scaffold fixture.',
        acceptanceCriteria: ['The system shall scaffold both areas on import.'],
        source: 'github',
        repo: 'org/repo',
        url: 'https://example.invalid/issues/7'
      })
    };
    const imported = await creator.importRemoteSpec({ id: '7', root, provider: 'github', scmProvider: fakeProvider });
    const content = fs.readFileSync(imported.filePath, 'utf8');
    const h1Index = content.indexOf('# Canonical import fixture');
    const planIndex = content.indexOf(PLAN);
    assert.ok(h1Index >= 0, 'import creates the full title H1');
    assert.ok(planIndex > h1Index, 'import places ## Implementation Plan below the H1 in one file');
    assert.ok(content.includes('Goal:'), 'imported human prose is ready for refine authoring');
    assert.ok(content.includes('Done when:'), 'imported plan carries Done when gates ready for refine authoring');
    for (const heading of RETIRED) {
      assert.ok(!content.includes(heading), `import must not carry retired heading ${heading}`);
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('canonical scaffold multi-attempt: a repeated import without --force throws and leaves the first file untouched', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00166-scaffold-retry-'));
  try {
    const fakeProvider = {
      fetchWorkItem: async (id) => ({
        id: String(id),
        title: 'Canonical import fixture',
        description: 'Imported body for the canonical scaffold fixture.',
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

test('canonical scaffold consumer: sdw-run derivation rejects a fresh scaffold until refine authoring adds EARS criteria', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00166-scaffold-derive-'));
  try {
    const created = creator.createNewSpec('Ship canonical scaffolds for reviewers and executors.', { root });
    const content = fs.readFileSync(created.filePath, 'utf8');
    assert.equal(derivation.isAgentReadySpec(content), false, 'a fresh sketch-only scaffold is not agent-ready');
    assert.throws(
      () => derivation.deriveAgentSpec(content, { slug: created.slug }),
      REWRITE,
      'a fresh scaffold fails closed instead of synthesizing criteria'
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
