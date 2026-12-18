'use strict';

// Spec 00135: experimental reverse-specs generated only from the constitution.
// AC1 bundle-only reading; AC2 output fence/refusal/--force; AC3 router order
// plus architecture first; AC4 authoring-valid self-contained specs; AC5
// binding contracts vs replaceable stack; AC6 gaps/broken links/missing
// router; AC7 disabled no-op and no delivery-hook invocation; AC8 round trip
// with originals removed; AC9 atomic inside-root writes and sdw-spec scanner
// exclusion. Tests drive sdw_project.cjs as a black box on temp projects.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { canonicalSpec } = require('./fixtures/canonical_spec.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');
const PROJECT_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-project', 'scripts', 'sdw_project.cjs');
const VALIDATE_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-spec', 'scripts', 'validate_spec.cjs');
const SHIP_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-ship-pr', 'scripts', 'sdw_ship_pr.cjs');

function makeProject(t, { enabled = true, splitLines = 300, label = 'rs' } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), `sdw-reverse-135-${label}-`));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
    specsDir: '{projectRoot}/.sdw/specs',
    constitution: { enabled, splitLines }
  }, null, 2) + '\n', 'utf8');
  return { root, specsDir, areasDir: path.join(specsDir, 'constitution'), outDir: path.join(specsDir, 'constitution', 'reverse-specs') };
}

function writeFile(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content, 'utf8');
}

function output(proc) { return `${proc.stdout || ''}${proc.stderr || ''}`; }

function runReverse(root, args = []) {
  return spawnSync(process.execPath, [PROJECT_SCRIPT, 'reverse-specs', '--root', root, ...args], { cwd: root, encoding: 'utf8' });
}

function runProject(root, subcommand, args = []) {
  return spawnSync(process.execPath, [PROJECT_SCRIPT, subcommand, '--root', root, ...args], { cwd: root, encoding: 'utf8' });
}

function hashFile(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function listOut(outDir) {
  if (!fs.existsSync(outDir)) return [];
  return fs.readdirSync(outDir).sort();
}

function validateGenerated(file) {
  return spawnSync(process.execPath, [VALIDATE_SCRIPT, '--mode=authoring', file], { encoding: 'utf8' });
}

function assertAllValid(outDir) {
  const files = listOut(outDir);
  assert.ok(files.length > 0, 'reverse-specs output is non-empty');
  for (const name of files) {
    const result = validateGenerated(path.join(outDir, name));
    assert.equal(result.status, 0, `${name} passes authoring validation: ${output(result)}`);
    const content = fs.readFileSync(path.join(outDir, name), 'utf8');
    assert.ok(!/\b\d{5}-[a-z0-9-]+\.md\b/i.test(content), `${name} carries no original spec filename reference`);
    assert.ok(!content.includes('index.specs.md'), `${name} carries no registry reference`);
  }
  return files;
}

function writeInlineBundle(specsDir, { architecture = true } = {}) {
  const archSection = architecture
    ? `## Project architecture

- The system shall expose the alpha CLI surface as a binding observable contract.
- Current stack choice: Node.js CommonJS modules; this current stack is replaceable by an equivalent stack.

`
    : '';
  writeFile(path.join(specsDir, 'constitution.md'), `# Product Constitution — fixture
<!-- sdw-constitution:managed -->
- Updated: 2026-12-15 · Specs folded: 1 · Areas: 1

## Project summary

Fixture product summary.

${archSection}## Areas

### beta-area

Current beta behavior keeps records ready for export.

#### Requirements

- The system shall export beta records nightly.

#### Acceptance criteria

- AC1: The system shall finish beta exports with marker BETA_EXPORT_DONE.

#### Architecture & stack

- Binding observable contracts: the beta file format stays observable; the current stack choice is replaceable.

<!-- /sdw-constitution:managed -->
`);
}

function writeSplitBundle(specsDir, areasDir) {
  writeFile(path.join(specsDir, 'constitution.md'), `# Product Constitution — fixture
<!-- sdw-constitution:managed -->
- Updated: 2026-12-15 · Specs folded: 2 · Areas: 2

## Project architecture

- Binding observable contracts: CLI surface and exit codes stay observable on a rebuild.
- Current stack choice: Node.js CommonJS modules; this current stack is replaceable by an equivalent stack.

## Areas

| Area | Summary | Specs | Details |
|---|---|---|---|
| beta-area | Beta keeps records ready. | 1 | [area-beta-area.md](constitution/area-beta-area.md) |
| alpha-area | Alpha stores records. | 1 | [area-alpha-area.md](constitution/area-alpha-area.md) |

## Implemented specs

| Order | Prefix | Slug | Title | Area |
|---|---|---|---|---|
| 1 | 00001 | 00001-origin | Origin | alpha-area |
<!-- /sdw-constitution:managed -->
`);
  writeFile(path.join(areasDir, 'area-beta-area.md'), `# Area — beta-area
<!-- sdw-constitution:managed area:beta-area -->
## Current state

Beta keeps records ready for nightly export.

## Requirements

- The system shall export beta records nightly.

## Acceptance criteria

- AC1: The system shall finish beta exports with marker BETA_EXPORT_DONE.
<!-- /sdw-constitution:managed -->
`);
  writeFile(path.join(areasDir, 'area-alpha-area.md'), `# Area — alpha-area
<!-- sdw-constitution:managed area:alpha-area -->
## Current state

Alpha stores records atomically before acknowledging success.

## Requirements

- The system shall store alpha records atomically.

## Acceptance criteria

- AC1: The system shall acknowledge alpha saves only after persistence.
<!-- /sdw-constitution:managed -->
`);
}

test('AC8 round trip: agent-authored bundle, originals removed, bundle alone regenerates authoring-valid canonical specs', (t) => {
  const { root, specsDir, areasDir, outDir } = makeProject(t, { splitLines: 10, label: 'roundtrip' });
  const writeSpec = (prefix, suffix, title, marker, specDate) => {
    const slug = `${prefix}-${suffix}`;
    writeFile(path.join(specsDir, `${slug}.md`), canonicalSpec({
      id: prefix,
      slug,
      title,
      source: 'local',
      status: 'implemented',
      specDate,
      acs: [`The system shall show the save button label with marker ${marker}.`],
      extraPlan: '- Area: alpha-store',
    }));
    return { prefix, slug, title, specDate };
  };
  const first = writeSpec('00001', 'alpha-save-old', 'Alpha save old', 'SAVE_OLD_MARKER', '2026-01-01');
  const second = writeSpec('00002', 'alpha-save-new', 'Alpha save new', 'SAVE_NEW_MARKER', '2026-02-01');
  const rows = [first, second].map((r) => `| ${r.prefix} | ${r.slug} | ${r.title} | completed | medium | local | ${r.specDate} | PASS | - |`).join('\n');
  writeFile(path.join(specsDir, 'index.specs.md'), `# Specification Index\n\n## Specifications\n\n| Prefix | Slug | Title | Status | Priority | Source | Spec Date | Validation | Archival Date |\n|---|---|---|---|---|---|---|---|---|\n${rows}\n`);
  writeFile(path.join(root, 'src', 'alpha.cjs'), `'use strict';\nmodule.exports = {};\n`);

  const boot = runProject(root, 'bootstrap');
  assert.equal(boot.status, 0, `bootstrap exits 0: ${output(boot)}`);
  const areaFile = path.join(areasDir, 'area-alpha-store.md');
  assert.ok(fs.existsSync(areaFile), 'bootstrap writes the split area file');

  // The agent authors today's truth only; superseded wording never enters the block.
  const agentBlock = [
    '<!-- sdw-constitution:agent-state area:alpha-store -->',
    '<!-- synthesized-through: 2 -->',
    '## Current state',
    'Alpha save button behavior uses the label Armazenar; clicking submits.',
    '',
    '## Architecture & stack',
    '- Binding observable contract: the save button label stays observable.',
    '- Current stack choice: Node.js CommonJS modules; this stack is replaceable by an equivalent stack.',
    '',
    '## Requirements',
    '- The system shall label the save button Armazenar and submit on click.',
    '',
    '## Acceptance criteria',
    '- AC1: The system shall show the save button label with marker SAVE_NEW_MARKER.',
    '<!-- /sdw-constitution:agent-state -->'
  ].join('\n');
  const areaBefore = fs.readFileSync(areaFile, 'utf8');
  const replaced = areaBefore.replace(/<!-- sdw-constitution:agent-state area:alpha-store -->[\s\S]*?<!-- \/sdw-constitution:agent-state -->/, () => agentBlock);
  assert.notEqual(replaced, areaBefore, 'agent-state block injected into the split area file');
  fs.writeFileSync(areaFile, replaced, 'utf8');
  assert.equal(runProject(root, 'bootstrap').status, 0, 'rebuild keeps the authored agent block');

  // Remove originals and product code; the constitution bundle alone remains.
  for (const name of fs.readdirSync(specsDir)) {
    if (name.endsWith('.md') && name !== 'constitution.md') fs.rmSync(path.join(specsDir, name), { force: true });
  }
  fs.rmSync(path.join(root, 'src'), { recursive: true, force: true });

  const result = runReverse(root);
  assert.equal(result.status, 0, `reverse-specs exits 0 from the bundle alone: ${output(result)}`);
  const files = assertAllValid(outDir);
  assert.deepEqual(files, ['00001-project-architecture.md', '00002-alpha-store.md']);
  const areaContent = fs.readFileSync(path.join(outDir, '00002-alpha-store.md'), 'utf8');
  assert.ok(areaContent.includes('Armazenar'), 'current wording survives');
  assert.ok(!areaContent.includes('Gravar'), 'superseded wording is absent');
  assert.ok(!areaContent.includes('SAVE_OLD_MARKER'), 'superseded marker is absent');
  assert.ok(areaContent.includes('SAVE_NEW_MARKER'), 'current marker survives');
  assert.match(areaContent, /^# .+\n\n[^#]/m, 'generated spec opens with its title H1 followed by prose');
  assert.ok(areaContent.includes('## Implementation Plan'), 'generated spec uses the canonical Implementation Plan heading');
  const archContent = fs.readFileSync(path.join(outDir, '00001-project-architecture.md'), 'utf8');
  assert.match(archContent, /binding/i, 'architecture specification ACs state binding contracts (AC5)');
  assert.match(archContent, /replaceable/i, 'architecture specification ACs mark the stack replaceable (AC5)');
});

test('AC1: only the constitution bundle is read; escaping links are not followed and related in-bundle links are', (t) => {
  const { root, specsDir, areasDir, outDir } = makeProject(t, { label: 'ac1' });
  writeSplitBundle(specsDir, areasDir);
  writeFile(path.join(specsDir, 'poison-outside.md'), 'SECRET_POISON_MARKER_ORIGINAL\n');
  writeFile(path.join(specsDir, '00099-poison-origin.md'), '---\nid: "00099"\nslug: 00099-poison-origin\ntitle: "Poison origin"\nsource: local\nstatus: implemented\nspecDate: 2026-01-01\n---\n\nSECRET_POISON_MARKER_ORIGINAL\n');
  writeFile(path.join(root, 'package.json'), JSON.stringify({ name: 'fixture', engines: { node: 'SECRET_POISON_MARKER_PKG' } }));
  writeFile(path.join(root, 'src', 'product.cjs'), `'use strict';\n// SECRET_POISON_MARKER_CODE\n`);
  // Alpha area links outside the constitution (poison) and to a related in-bundle file.
  const alphaFile = path.join(areasDir, 'area-alpha-area.md');
  fs.appendFileSync(alphaFile, `\n## Related detail\n\n- See [outside](../poison-outside.md) and [notes](related-notes.md).\n`);
  writeFile(path.join(areasDir, 'related-notes.md'), `# Related notes\n\n## Requirements\n\n- The system shall keep the RELATED_IN_BUNDLE_MARKER note.\n`);

  const result = runReverse(root);
  assert.equal(result.status, 0, `reverse-specs exits 0: ${output(result)}`);
  assert.match(output(result), /escapes the constitution directory/, 'escaping link is reported');
  const files = assertAllValid(outDir);
  const combined = files.map((f) => fs.readFileSync(path.join(outDir, f), 'utf8')).join('\n');
  assert.ok(!combined.includes('SECRET_POISON'), 'no original spec, registry, package, or code content is read');
  assert.ok(combined.includes('RELATED_IN_BUNDLE_MARKER'), 'related in-bundle linked file is followed');
  assert.ok(combined.includes('BETA_EXPORT_DONE'), 'split area content converts');
});

test('AC3 inline mode: one spec per area in router order, architecture first only when present', (t) => {
  const withArch = makeProject(t, { label: 'ac3-arch' });
  writeInlineBundle(withArch.specsDir, { architecture: true });
  let result = runReverse(withArch.root);
  assert.equal(result.status, 0, output(result));
  assert.deepEqual(assertAllValid(withArch.outDir), ['00001-project-architecture.md', '00002-beta-area.md']);
  const archContent = fs.readFileSync(path.join(withArch.outDir, '00001-project-architecture.md'), 'utf8');
  assert.ok(!archContent.includes('current-state detail for this area is missing'), 'architecture bullets alone do not raise a false current-state gap');

  const noArch = makeProject(t, { label: 'ac3-noarch' });
  writeInlineBundle(noArch.specsDir, { architecture: false });
  result = runReverse(noArch.root);
  assert.equal(result.status, 0, output(result));
  assert.deepEqual(assertAllValid(noArch.outDir), ['00001-beta-area.md']);
});

test('AC2: non-empty output refuses without --force untouched; --force replaces the whole directory; originals and registry untouched', (t) => {
  const { root, specsDir, outDir } = makeProject(t, { label: 'ac2' });
  writeInlineBundle(specsDir);
  const original = path.join(specsDir, '00001-origin.md');
  const registry = path.join(specsDir, 'index.specs.md');
  writeFile(original, 'original spec hash guard\n');
  writeFile(registry, 'registry hash guard\n');
  const beforeOriginal = hashFile(original);
  const beforeRegistry = hashFile(registry);
  writeFile(path.join(outDir, 'sentinel.txt'), 'sentinel\n');
  const beforeSentinel = hashFile(path.join(outDir, 'sentinel.txt'));

  let result = runReverse(root);
  assert.equal(result.status, 1, 'refusal exits non-zero');
  assert.equal(hashFile(path.join(outDir, 'sentinel.txt')), beforeSentinel, 'sentinel untouched after refusal');
  assert.deepEqual(listOut(outDir), ['sentinel.txt']);

  result = runReverse(root, ['--force']);
  assert.equal(result.status, 0, `forced run exits 0: ${output(result)}`);
  assert.ok(!fs.existsSync(path.join(outDir, 'sentinel.txt')), '--force replaces the whole directory');
  assert.deepEqual(assertAllValid(outDir), ['00001-project-architecture.md', '00002-beta-area.md']);
  assert.equal(hashFile(original), beforeOriginal, 'original spec untouched');
  assert.equal(hashFile(registry), beforeRegistry, 'registry untouched');
  const areasDir = path.join(specsDir, 'constitution');
  assert.ok(!fs.readdirSync(areasDir).some((n) => n.startsWith('.reverse-specs-')), 'no staging or backup directories remain (AC9)');
});

test('AC6: broken area link is reported, marked as a gap, and remaining areas still convert', (t) => {
  const { root, specsDir, areasDir, outDir } = makeProject(t, { label: 'ac6-broken' });
  writeSplitBundle(specsDir, areasDir);
  fs.rmSync(path.join(areasDir, 'area-beta-area.md'));
  const result = runReverse(root, ['--json']);
  assert.equal(result.status, 0, `broken link degrades, not fails: ${output(result)}`);
  const parsed = JSON.parse(result.stdout);
  assert.ok(parsed.gaps.some((g) => g.includes('could not be read')), 'JSON reports the broken-link gap');
  const files = assertAllValid(outDir);
  assert.deepEqual(files, ['00001-project-architecture.md', '00002-beta-area.md', '00003-alpha-area.md']);
  const beta = fs.readFileSync(path.join(outDir, '00002-beta-area.md'), 'utf8');
  assert.match(beta, /Gap:/, 'gap is marked in the output');
  assert.match(beta, /could not be read/, 'gap names the unreadable link');
  assert.ok(beta.includes('Beta keeps records ready'), 'router summary still carries into the broken area spec');
  assert.ok(fs.readFileSync(path.join(outDir, '00003-alpha-area.md'), 'utf8').includes('Alpha stores records atomically'));
});

test('AC6: missing detail is marked as a gap and summary-only bundles still convert', (t) => {
  const { root, specsDir, areasDir, outDir } = makeProject(t, { label: 'ac6-gap' });
  writeSplitBundle(specsDir, areasDir);
  writeFile(path.join(areasDir, 'area-alpha-area.md'), `# Area — alpha-area\n\n## Current state\n\nAlpha summary-only current state.\n`);
  const result = runReverse(root);
  assert.equal(result.status, 0, output(result));
  const files = assertAllValid(outDir);
  const alpha = fs.readFileSync(path.join(outDir, files.find((f) => f.includes('alpha'))), 'utf8');
  assert.match(alpha, /structured requirement detail for this area is missing/, 'missing detail gap is marked');
  assert.ok(alpha.includes('Alpha summary-only current state'), 'readable remainder carried over');
});

test('AC6: missing or unreadable router fails non-zero and writes nothing, even with --force', (t) => {
  const { root, specsDir, outDir } = makeProject(t, { label: 'ac6-router' });
  writeFile(path.join(outDir, 'sentinel.txt'), 'sentinel\n');
  const before = hashFile(path.join(outDir, 'sentinel.txt'));
  for (const args of [[], ['--force']]) {
    const result = runReverse(root, args);
    assert.equal(result.status, 1, `missing router exits non-zero for args ${args.join(' ') || '(none)'}`);
    assert.equal(hashFile(path.join(outDir, 'sentinel.txt')), before, 'previous output untouched');
  }
  assert.ok(!fs.readdirSync(path.join(specsDir, 'constitution')).some((n) => n.startsWith('.reverse-specs-')), 'no staging leftovers');
});

test('AC7: disabled constitution exits 0 writing nothing and no delivery hook invokes reverse-specs', (t) => {
  const { root, specsDir, outDir } = makeProject(t, { enabled: false, label: 'ac7' });
  const result = runReverse(root);
  assert.equal(result.status, 0, `disabled exits 0: ${output(result)}`);
  assert.ok(!fs.existsSync(outDir), 'disabled writes no output directory');
  assert.ok(!fs.existsSync(path.join(specsDir, 'constitution')), 'disabled creates no areas directory');
  const shipSource = fs.readFileSync(SHIP_SCRIPT, 'utf8');
  assert.ok(!shipSource.includes('reverse-specs'), 'ship/delivery script never invokes reverse-specs');
});

test('AC9: sdw-spec scanners never mistake reverse-specs output for real specifications', (t) => {
  const { root, specsDir, outDir } = makeProject(t, { label: 'ac9' });
  writeInlineBundle(specsDir);
  const result = runReverse(root);
  assert.equal(result.status, 0, output(result));
  assertAllValid(outDir);
  const { scanSpecsDir } = require(path.join(REPO_ROOT, 'skills', 'sdw-spec', 'scripts', 'spec_index.cjs'));
  const entries = scanSpecsDir({ root });
  assert.ok(!entries.some((e) => String(e.slug || '').includes('beta-area') || String(e.filename || '').includes('reverse-specs')), 'scanner ignores reverse-specs files');
  assert.ok(entries.every((e) => !String(e.filename || '').includes('constitution')), 'scanner sees no constitution subtree files');
});

// --- 00188: prohibition-bearing area prose must not block generation --------

// Head versions are read with git show so this test pins the HEAD constitution
// bundle even when a maintainer-local reword sits uncommitted in the work tree.
function headConstitutionBundle(t, label = 'head') {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), `sdw-reverse-188-${label}-`));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const specsDir = path.join(root, '.sdw', 'specs');
  const areasDir = path.join(specsDir, 'constitution');
  fs.mkdirSync(areasDir, { recursive: true });
  writeFile(path.join(root, '.sdw', 'config.json'), JSON.stringify({
    specsDir: '{projectRoot}/.sdw/specs',
    constitution: { enabled: true, splitLines: 300 }
  }, null, 2) + '\n', 'utf8');
  const headFile = (rel) => {
    const proc = spawnSync('git', ['show', `HEAD:${rel}`], { cwd: REPO_ROOT, encoding: 'utf8' });
    assert.equal(proc.status, 0, `HEAD carries ${rel}: ${output(proc)}`);
    return proc.stdout;
  };
  const router = headFile('.sdw/specs/constitution.md');
  writeFile(path.join(specsDir, 'constitution.md'), router);
  const tree = spawnSync('git', ['ls-tree', '-r', '--name-only', 'HEAD', '--', '.sdw/specs/constitution/'], { cwd: REPO_ROOT, encoding: 'utf8' });
  assert.equal(tree.status, 0, `git enumerates HEAD area files: ${output(tree)}`);
  const areaFiles = tree.stdout.split(/\r?\n/).filter((rel) => /^\.sdw\/specs\/constitution\/area-[^/]+\.md$/.test(rel));
  assert.ok(areaFiles.length > 0, 'HEAD bundle carries area detail files');
  for (const rel of areaFiles) writeFile(path.join(areasDir, path.basename(rel)), headFile(rel));
  return { root, specsDir, areasDir, outDir: path.join(areasDir, 'reverse-specs'), router, areaFiles };
}

function writeBarBundle(specsDir) {
  writeFile(path.join(specsDir, 'constitution.md'), [
    '# Product Constitution — 00188 bar fixture',
    '<!-- sdw-constitution:managed -->',
    '- Updated: 2026-12-18 · Specs folded: 1 · Areas: 1',
    '', '## Project summary', '', 'Fixture product summary.', '',
    '## Project architecture', '',
    '- Binding observable contracts: the batch manifest format stays observable.',
    '- Current stack choice: Node.js CommonJS modules; this stack is replaceable.', '',
    '## Areas', '',
    '### sdw-batch', '',
    '`sdw-batch` coordinates a queue of specifications by delegating each item to other skills (BAR_AREA_DELEGATION_ONLY).',
    '- `sdw-batch` never implements, reviews, or commits code itself; implementation,',
    '  scoring, delivery, review, and shipping stay entirely in other skills.', '',
    '#### Requirements', '',
    '- The system shall record each delegated queue outcome.', '',
    '#### Acceptance criteria', '',
    '- AC1: The system shall delegate each queue item without implementing it.', '',
    '<!-- /sdw-constitution:managed -->', ''
  ].join('\n'));
}

test('00188 AC1: a prohibition-bearing area generates an authoring-valid reverse-spec that preserves the bar', (t) => {
  const { root, specsDir, outDir } = makeProject(t, { label: '188-ac1' });
  writeBarBundle(specsDir);

  const result = runReverse(root);
  assert.equal(result.status, 0, `reverse-specs must exit 0 on a bar-bearing bundle: ${output(result)}`);
  const files = assertAllValid(outDir);
  const batchFiles = files.filter((name) => name.includes('sdw-batch'));
  assert.equal(batchFiles.length, 1, 'exactly one reverse-spec is generated for the bar-bearing area');
  const batch = fs.readFileSync(path.join(outDir, batchFiles[0]), 'utf8');
  assert.ok(batch.includes('BAR_AREA_DELEGATION_ONLY'), 'bar-bearing current-state prose survives into the generated spec');
  assert.match(batch, /never implements, reviews, or commits/i, 'the Area 1 prohibition is preserved as an acceptance target, not deleted');
  const validated = validateGenerated(path.join(outDir, batchFiles[0]));
  assert.equal(validated.status, 0, `the bar-bearing reverse-spec passes validate_spec.cjs --mode=authoring: ${output(validated)}`);
});

test('00188 AC2: HEAD constitution-only bundle exits 0 with architecture-first authoring-valid specs and honest gaps', (t) => {
  const p = headConstitutionBundle(t, 'ac2');
  const inputs = [path.join(p.specsDir, 'constitution.md'), ...p.areaFiles.map((rel) => path.join(p.areasDir, path.basename(rel)))];
  const before = inputs.map(hashFile);
  const result = runReverse(p.root, ['--json']);
  assert.equal(result.status, 0, `reverse-specs exits 0 from the HEAD constitution-only bundle: ${output(result)}`);
  const parsed = JSON.parse(result.stdout);
  assert.equal(parsed.code, 0, `JSON result reports code 0: ${result.stdout}`);
  assert.ok(Array.isArray(parsed.gaps), 'gaps are reported as data rather than hidden');
  const files = assertAllValid(p.outDir);
  assert.equal(files.length, p.areaFiles.length + 1, 'one architecture spec plus one spec per HEAD area');
  assert.equal(files[0], '00001-project-architecture.md', 'the project architecture spec is written first');
  const areaSlugs = p.areaFiles.map((rel) => path.basename(rel, '.md').replace(/^area-/, ''));
  for (const slug of areaSlugs) {
    assert.ok(files.some((name) => name.endsWith(`-${slug}.md`)), `HEAD area ${slug} has its own reverse-spec`);
  }
  for (const name of files) {
    const validated = validateGenerated(path.join(p.outDir, name));
    assert.equal(validated.status, 0, `${name} passes validate_spec.cjs --mode=authoring: ${output(validated)}`);
  }
  inputs.forEach((file, index) => {
    assert.equal(hashFile(file), before[index], `${path.basename(file)} input is byte-identical after generation`);
  });
});

test('00188 AC2 gaps: a broken HEAD area link is reported in JSON and marked in output, not hidden', (t) => {
  const p = headConstitutionBundle(t, 'ac2-gaps');
  fs.rmSync(path.join(p.areasDir, 'area-sdw-memory.md'));
  const result = runReverse(p.root, ['--json']);
  assert.equal(result.status, 0, `a broken link degrades rather than fails: ${output(result)}`);
  const parsed = JSON.parse(result.stdout);
  assert.ok(
    parsed.gaps.some((gap) => /area-sdw-memory\.md/.test(gap) && /could not be read/.test(gap)),
    `JSON reports the broken-link gap: ${JSON.stringify(parsed.gaps)}`
  );
  assert.match(output(result), /gap:.*area-sdw-memory\.md/, 'the gap is printed, not swallowed');
  const files = assertAllValid(p.outDir);
  const memorySpec = files.find((name) => name.endsWith('-sdw-memory.md'));
  assert.ok(memorySpec, 'the broken area still gets a reverse-spec');
  const content = fs.readFileSync(path.join(p.outDir, memorySpec), 'utf8');
  assert.match(content, /Gap:/, 'the generated spec marks the gap');
  assert.match(content, /could not be read/, 'the generated spec names the unreadable link');
});

// --- 00188 Task 2: retained provenance / staging semantics + PR fixture ----

test('00188 AC4: generated reverse-specs carry no original spec or registry references and only neutral constitution provenance', (t) => {
  const { root, specsDir, outDir } = makeProject(t, { label: '188-ac4' });
  writeBarBundle(specsDir);

  // Plant original specifications, the registry and product code outside the
  // constitution bundle. Distinctive markers must never reach generated output.
  writeFile(path.join(specsDir, '00042-sdw-batch-origin.md'), [
    '---', 'id: "00042"', 'slug: 00042-sdw-batch-origin', 'title: "Batch origin"',
    'source: github', 'status: implemented', 'specDate: 2026-01-01', '---', '',
    'ORIGINAL_SPEC_POISON_188'
  ].join('\n'));
  writeFile(path.join(specsDir, 'index.specs.md'), '# Specification Index\n\nREGISTRY_POISON_188\n');
  writeFile(path.join(root, 'src', 'poison.cjs'), '// CODE_POISON_188\n');

  const result = runReverse(root);
  assert.equal(result.status, 0, `reverse-specs exits 0: ${output(result)}`);
  const files = assertAllValid(outDir);
  assert.ok(files.length >= 2, 'the architecture spec and the bar-bearing area spec are generated');

  for (const name of files) {
    const content = fs.readFileSync(path.join(outDir, name), 'utf8');
    assert.ok(!/\b\d{5}-[a-z0-9][a-z0-9-]*\.md\b/i.test(content), `${name} carries no original spec filename reference`);
    assert.ok(!content.includes('index.specs.md'), `${name} carries no registry reference`);
    for (const poison of ['ORIGINAL_SPEC_POISON_188', 'REGISTRY_POISON_188', 'CODE_POISON_188']) {
      assert.ok(!content.includes(poison), `${name} carries no original/registry/code content (${poison})`);
    }
    assert.ok(
      content.includes('Provenance: experimentally generated from the Product Constitution.'),
      `${name} carries the exact neutral constitution provenance line`
    );
    const provenanceLines = content.split(/\r?\n/).filter((line) => /provenance|generated from|source file|derived from/i.test(line));
    assert.ok(provenanceLines.length > 0, `${name} declares its provenance`);
    for (const line of provenanceLines) {
      assert.ok(!/\b\d{5}-[a-z0-9-]+\.md\b/i.test(line) && !line.includes('index.specs.md'), `${name} provenance is neutral: ${line}`);
      assert.ok(!/from `(?:area-|000\d\d-)|from spec /i.test(line), `${name} provenance names no original file: ${line}`);
    }
    assert.match(content, /^source: "local"$/m, `${name} frontmatter source is neutral local, not an original spec`);
  }
});

test('00188 AC5: a staging validation failure exits 1 and leaves a previous successful output directory intact', (t) => {
  const { root, specsDir, areasDir, outDir } = makeProject(t, { label: '188-ac5' });
  writeBarBundle(specsDir);

  // First run succeeds from the prohibition-bearing bundle.
  let result = runReverse(root);
  assert.equal(result.status, 0, `first run exits 0: ${output(result)}`);
  const firstFiles = assertAllValid(outDir);
  const before = new Map(firstFiles.map((name) => [name, hashFile(path.join(outDir, name))]));

  // Replace the router with a bundle whose generated spec fails authoring
  // validation (an area with no usable prose or detail gives an empty human
  // area). This drives the staging validation failure path, not the fence.
  writeFile(path.join(specsDir, 'constitution.md'), [
    '# Product Constitution — 00188 invalid staging fixture',
    '<!-- sdw-constitution:managed -->',
    '- Updated: 2026-12-18 · Specs folded: 1 · Areas: 1',
    '', '## Project summary', '', 'Fixture product summary.', '',
    '## Areas', '',
    '### gamma-area', '',
    '[details](constitution/area-gamma-area.md)', '',
    '<!-- /sdw-constitution:managed -->', ''
  ].join('\n'));
  writeFile(path.join(areasDir, 'area-gamma-area.md'), [
    '# Area — gamma-area',
    '<!-- sdw-constitution:managed area:gamma-area -->',
    '## Current state', '',
    '## Delivered features', '',
    '| Prefix | Feature |', '|---|---|', '| 00001 | Gamma |',
    '<!-- /sdw-constitution:managed -->', ''
  ].join('\n'));

  // --force is required to enter generation; otherwise the non-empty output
  // fence would refuse for a different reason.
  result = runReverse(root, ['--force']);
  assert.equal(result.status, 1, `staging validation failure exits 1: ${output(result)}`);
  assert.match(output(result), /failed authoring validation/, 'the CLI names the authoring validation failure');
  assert.match(output(result), /previous output left intact/, 'the CLI confirms the previous output is preserved');

  assert.deepEqual(listOut(outDir), firstFiles, 'the previous output file set is intact');
  for (const [name, hash] of before) {
    assert.equal(hashFile(path.join(outDir, name)), hash, `${name} is byte-identical after the failed run`);
  }
  assert.ok(
    !fs.readdirSync(areasDir).some((n) => n.startsWith('.reverse-specs-')),
    'no staging or backup directory remains after the failure'
  );
});

test('00188 AC6: prohibition-bearing fixtures survive generation end to end on Node 22', (t) => {
  assert.match(process.version, /^v22\./, `the regression suite must run on Node 22 (got ${process.version})`);

  const variants = [
    { word: 'never', bar: '`sdw-batch` never implements, reviews, or commits code itself; implementation stays in other skills.' },
    { word: 'must not', bar: '`sdw-batch` must not implement, review, or commit code itself; they stay in other skills.' },
    { word: 'shall not', bar: '`sdw-batch` shall not implement, review, or commit code itself; they stay in other skills.' },
    { word: 'do not', bar: '`sdw-batch` do not implement, review, or commit code itself; they stay in other skills.' }
  ];
  for (const variant of variants) {
    const label = `188-ac6-${variant.word.replace(/\s+/g, '')}`;
    const { root, specsDir, outDir } = makeProject(t, { label });
    writeFile(path.join(specsDir, 'constitution.md'), [
      '# Product Constitution — 00188 prohibition variant fixture',
      '<!-- sdw-constitution:managed -->',
      '- Updated: 2026-12-18 · Specs folded: 1 · Areas: 1',
      '', '## Project summary', '', 'Fixture product summary.', '',
      '## Project architecture', '',
      '- Binding observable contracts: the batch manifest format stays observable.',
      '- Current stack choice: Node.js CommonJS modules; this stack is replaceable.', '',
      '## Areas', '',
      '### sdw-batch', '',
      '`sdw-batch` delegates each queue item to other skills (BAR_188_AC6).',
      variant.bar, '',
      '#### Requirements', '',
      '- The system shall record each delegated queue outcome.', '',
      '#### Acceptance criteria', '',
      '- AC1: The system shall delegate each queue item without implementing it.', '',
      '<!-- /sdw-constitution:managed -->', ''
    ].join('\n'));

    const result = runReverse(root);
    assert.equal(result.status, 0, `reverse-specs exits 0 for the "${variant.word}" bar: ${output(result)}`);
    const files = assertAllValid(outDir);
    const batchFile = files.find((name) => name.includes('sdw-batch'));
    assert.ok(batchFile, `a reverse-spec exists for the "${variant.word}" fixture`);
    const content = fs.readFileSync(path.join(outDir, batchFile), 'utf8');
    assert.ok(content.includes('BAR_188_AC6'), `"${variant.word}" fixture detail survives end to end`);
    assert.match(content, /implements?, reviews?, or commits?/i, `"${variant.word}" bar is preserved in generated output`);
    const validated = validateGenerated(path.join(outDir, batchFile));
    assert.equal(validated.status, 0, `generated spec passes authoring validation for "${variant.word}": ${output(validated)}`);
  }
});
