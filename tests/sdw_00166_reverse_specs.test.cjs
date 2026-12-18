'use strict';

// 00166 Task 3 (Test Authoring: Validator-Gated Reverse Specs).
// AC22 pins the canonical output shape of reverse-specs; AC23 pins that a
// validation failure aborts before the generate-then-swap and leaves the
// previous output directory intact. TDD RED assertions driven through the
// sdw-project CLI on hermetic temp projects.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');

const REPO_ROOT = path.resolve(__dirname, '..');
const PROJECT_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-project', 'scripts', 'sdw_project.cjs');

function makeProject(t, label) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), `00166-ac22-${label}-`));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const specsDir = path.join(root, '.sdw', 'specs');
  const areasDir = path.join(specsDir, 'constitution');
  fs.mkdirSync(specsDir, { recursive: true });
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
    specsDir: '{projectRoot}/.sdw/specs',
    constitution: { enabled: true, splitLines: 300 }
  }, null, 2) + '\n', 'utf8');
  return { root, specsDir, areasDir, outDir: path.join(areasDir, 'reverse-specs'), router: path.join(specsDir, 'constitution.md') };
}

function writeFile(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content, 'utf8');
}

function output(proc) { return `${proc.stdout || ''}${proc.stderr || ''}`; }

function runReverse(root, args = []) {
  return spawnSync(process.execPath, [PROJECT_SCRIPT, 'reverse-specs', '--root', root, ...args], {
    cwd: root, encoding: 'utf8'
  });
}

function listOut(outDir) {
  if (!fs.existsSync(outDir)) return [];
  return fs.readdirSync(outDir).sort();
}

function hash(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function writeInlineBundle(p, { prose = 'Beta keeps records ready for nightly export.' } = {}) {
  writeFile(p.router, [
    '# Product Constitution — 00166 reverse fixture',
    '<!-- sdw-constitution:managed -->',
    '- Updated: 2026-12-15 · Specs folded: 1 · Areas: 1',
    '', '## Project summary', '', 'Fixture product summary.', '',
    '## Project architecture', '',
    '- Binding observable contracts: the beta file format stays observable.',
    '- Current stack choice: Node.js CommonJS modules; this stack is replaceable.', '',
    '## Areas', '',
    '### beta-area', '',
    prose, '',
    '#### Requirements', '',
    '- The system shall export beta records nightly.', '',
    '#### Acceptance criteria', '',
    '- AC1: The system shall finish beta exports with marker BETA_EXPORT_DONE.', '',
    '<!-- /sdw-constitution:managed -->', ''
  ].join('\n'));
}

// --- AC22: canonical output shape -----------------------------------------

test('AC22: reverse-specs writes full H1 title, human prose directly below it, and ## Implementation Plan above steps and criteria', (t) => {
  const p = makeProject(t, 'ac22-shape');
  writeInlineBundle(p);

  const result = runReverse(p.root, ['--force']);
  assert.equal(result.status, 0, `reverse-specs must exit 0: ${output(result)}`);
  const files = listOut(p.outDir).filter((name) => name.endsWith('.md'));
  assert.ok(files.length > 0, 'reverse-specs produced at least one specification');

  for (const name of files) {
    const text = fs.readFileSync(path.join(p.outDir, name), 'utf8');
    const titleMatch = text.match(/^title:\s*"([^"]+)"\s*$/m);
    assert.ok(titleMatch, `${name} declares a frontmatter title`);

    const h1 = text.match(/^#\s+(.+)$/m);
    assert.ok(h1, `${name} opens with an H1`);
    assert.equal(h1[0], `# ${titleMatch[1]}`, `${name} uses the full frontmatter title as its first H1`);

    const lines = text.split(/\r?\n/);
    const fmEnd = lines.indexOf('---', 1);
    const firstNonEmpty = lines.slice(fmEnd + 1).find((line) => line.trim());
    assert.equal(firstNonEmpty, h1[0], `${name} has the H1 as the first non-empty line after frontmatter`);

    const afterH1 = lines.slice(lines.indexOf(h1[0]) + 1).find((line) => line.trim());
    assert.ok(afterH1 && !afterH1.startsWith('#'), `${name} puts human prose directly below the H1 (got "${afterH1}")`);

    const planIndex = text.indexOf('## Implementation Plan');
    assert.ok(planIndex > 0, `${name} carries the exact ## Implementation Plan heading`);
    const stepsIndex = text.indexOf('### Steps');
    assert.ok(stepsIndex > planIndex, `${name} places ### Steps inside the Implementation Plan area`);
    const acIndex = text.search(/^- AC\d+:/m);
    assert.ok(acIndex > planIndex, `${name} places acceptance criteria inside the Implementation Plan area`);
    assert.ok(!/^##\s+Description\s*$/m.test(text), `${name} no longer emits the retired ## Description heading`);
  }
});

// --- AC23: validation failure aborts before the swap ----------------------

test('AC23: a generated spec that fails authoring validation exits 1 before swapping the output directory, leaving the previous directory intact', (t) => {
  const p = makeProject(t, 'ac23-swap');
  // An area with no usable prose and no detail generates a spec whose human
  // area is empty, which fails validate_spec.cjs --mode=authoring.
  writeFile(p.router, [
    '# Product Constitution — 00166 invalid reverse fixture',
    '<!-- sdw-constitution:managed -->',
    '- Updated: 2026-12-15 · Specs folded: 1 · Areas: 1',
    '', '## Project summary', '', 'Fixture product summary.', '',
    '## Areas', '',
    '### gamma-area', '',
    '[details](constitution/area-gamma-area.md)', '',
    '<!-- /sdw-constitution:managed -->', ''
  ].join('\n'));
  writeFile(path.join(p.areasDir, 'area-gamma-area.md'), [
    '# Area — gamma-area',
    '<!-- sdw-constitution:managed area:gamma-area -->',
    '## Current state', '',
    '## Delivered features', '',
    '| Prefix | Feature |', '|---|---|', '| 00001 | Gamma |',
    '<!-- /sdw-constitution:managed -->', ''
  ].join('\n'));

  const sentinel = path.join(p.outDir, 'previous-output.md');
  writeFile(sentinel, 'PREVIOUS_OUTPUT_SENTINEL_00166\n');
  const before = hash(sentinel);

  const result = runReverse(p.root, ['--force']);
  assert.equal(result.status, 1, `a generated spec that fails validation must exit 1: ${output(result)}`);
  assert.ok(fs.existsSync(sentinel), 'the previous output file still exists');
  assert.equal(hash(sentinel), before, 'the previous output file is byte-identical');
  assert.deepEqual(listOut(p.outDir), ['previous-output.md'], 'the output directory was not swapped');
});
