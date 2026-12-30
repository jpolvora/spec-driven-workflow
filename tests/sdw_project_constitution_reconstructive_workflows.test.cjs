'use strict';

// 00166 constitution workflows: reconstructive sections are authored by the
// agent inside the area's agent-state block, serialized in split or inline
// layouts, projected into the project architecture section, and only checked
// for completeness/evidence from the constitution itself.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const specIndex = require('../skills/sdw-spec/scripts/spec_index.cjs');
const { canonicalSpec } = require('./fixtures/canonical_spec.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');
const PROJECT_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-project', 'scripts', 'sdw_project.cjs');

function makeRoot(t, label) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), `sdw-00166-recon-wf-${label}-`));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return root;
}

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n', 'utf8');
}

function writeFile(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content, 'utf8');
}

function output(proc) {
  return `${proc.stdout || ''}${proc.stderr || ''}`;
}

function makeProject(t, { splitLines = 10, label = 'wf' } = {}) {
  const root = makeRoot(t, label);
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  writeJson(path.join(root, '.sdw', 'config.json'), {
    specsDir: '{projectRoot}/.sdw/specs',
    constitution: { enabled: true, splitLines }
  });
  return { root, specsDir, areasDir: path.join(specsDir, 'constitution') };
}

function runProject(root, subcommand, args = []) {
  return spawnSync(process.execPath, [PROJECT_SCRIPT, subcommand, '--root', root, ...args], {
    cwd: root,
    encoding: 'utf8'
  });
}

function writeSpec(specsDir, { prefix, suffix, title, area, acs }) {
  const slug = `${prefix}-${suffix}`;
  const content = canonicalSpec({
    id: prefix,
    slug,
    title,
    source: 'local',
    status: 'implemented',
    specDate: '2026-01-01',
    acs: acs || [`The system shall provide ${title}.`],
    extraPlan: `- Area: ${area}`,
  });
  fs.writeFileSync(path.join(specsDir, `${slug}.md`), content, 'utf8');
  return { prefix, slug, title, status: 'completed', specDate: '2026-01-01' };
}

function writeRegistry(specsDir, rows) {
  const lines = [
    '# Specification Index',
    '',
    '## Specifications',
    '',
    '| Prefix | Slug | Title | Status | Priority | Source | Spec Date | Validation | Archival Date |',
    '|---|---|---|---|---|---|---|---|---|',
    ...rows.map((row) => `| ${row.prefix} | ${row.slug} | ${row.title} | ${row.status} | medium | local | ${row.specDate} | PASS | - |`),
    ''
  ];
  fs.writeFileSync(path.join(specsDir, 'index.specs.md'), lines.join('\n'), 'utf8');
}

function listAreaFiles(areasDir) {
  if (!fs.existsSync(areasDir)) return [];
  return fs.readdirSync(areasDir)
    .filter((name) => /^area-[a-z0-9-]+\.md$/.test(name))
    .map((name) => path.join(areasDir, name))
    .sort();
}

function areaBlock(area, body, synthesizedThrough = 1) {
  return [
    `<!-- sdw-constitution:agent-state area:${area} -->`,
    `<!-- synthesized-through: ${synthesizedThrough} -->`,
    body.trim(),
    '<!-- /sdw-constitution:agent-state -->'
  ].join('\n');
}

function injectBlock(content, area, body, synthesizedThrough = 1) {
  const block = areaBlock(area, body, synthesizedThrough);
  const pattern = new RegExp(`<!-- sdw-constitution:agent-state area:${area} -->[\\s\\S]*?<!-- \\/sdw-constitution:agent-state -->`);
  assert.ok(pattern.test(content), `empty agent-state block exists for ${area}`);
  return content.replace(pattern, () => block);
}

function areaBody(area, token) {
  return `## Current state
${token} records stay available to the product.

## Architecture & stack
- Current stack choice: Node.js 22 with CommonJS modules; this stack is replaceable by an equivalent stack.
- Binding observable contract: CLI \`sdw-${area} run --check\` and exit code \`17\` stay observable.
- Binding observable contract: config key \`${area}.retentionDays\` and interface \`save${token}Interface\` stay observable.

## Business rules
- Rule RULE_${token}_UNIQUE: every stored ${token} key stays unique.

## Features / behavior
- Feature FEATURE_${token}_SAVE: saving a ${token} record validates then persists it atomically.

## Data & state
- State DATA_${token}_RECORD: a ${token} record stores key, value and createdAt.

## Interfaces
- Interface \`save${token}Interface\` persists one ${token} record.
- Exit code \`17\` reports ${token} drift.

## Configuration
- Config key \`${area}.retentionDays\` (default: \`30\`) configures the ${token} retention window.

## Constraints
- Constraint CONSTRAINT_${token}_STDLIB: uses the Node.js standard library only.

## Vocabulary
- Term VOCAB_${token}_RECORD: "${token} record" means one persisted entry.

## Target files
- \`src/${area}/store.cjs\``;
}

function writeAlphaCode(root) {
  writeFile(path.join(root, 'src', 'alpha-store', 'store.cjs'), `'use strict';

const DEFAULTS = { 'alpha-store.retentionDays': 30 };

function saveALPHAInterface(record, config) {
  const value = config['alpha-store.retentionDays'] ?? DEFAULTS['alpha-store.retentionDays'];
  return { record, value };
}

module.exports = { saveALPHAInterface };

if (process.argv.includes('--check')) process.exit(17);
`);
}

function richProject(t, { splitLines = 10, label = 'rich' } = {}) {
  const project = makeProject(t, { splitLines, label });
  writeAlphaCode(project.root);
  const spec = writeSpec(project.specsDir, {
    prefix: '00001',
    suffix: 'alpha-store',
    title: 'ALPHA alpha-store service',
    area: 'alpha-store',
    acs: ['The system shall save alpha-store records with marker ALPHA_AC_SAVE_00166.']
  });
  writeRegistry(project.specsDir, [spec]);
  assert.equal(runProject(project.root, 'bootstrap').status, 0, 'fixture bootstrap exits 0');
  const body = areaBody('alpha-store', 'ALPHA');
  const areaFile = path.join(project.areasDir, 'area-alpha-store.md');
  if (splitLines <= 10) {
    assert.ok(fs.existsSync(areaFile), 'split bootstrap writes the area subfile');
    writeFile(areaFile, injectBlock(fs.readFileSync(areaFile, 'utf8'), 'alpha-store', body));
  } else {
    const router = path.join(project.specsDir, 'constitution.md');
    writeFile(router, injectBlock(fs.readFileSync(router, 'utf8'), 'alpha-store', body));
  }
  const rebuilt = runProject(project.root, 'bootstrap');
  assert.equal(rebuilt.status, 0, `authored bootstrap exits 0: ${output(rebuilt)}`);
  return { ...project, spec, router: path.join(project.specsDir, 'constitution.md') };
}

function headingsOf(content) {
  return [...content.matchAll(/^#{2,6}\s+(.+?)\s*$/gm)].map((m) => m[1]);
}

function routerArchitecture(content) {
  return (String(content || '').match(/^## Project architecture\r?\n([\s\S]*?)(?=\r?\n## )/m) || [])[1] || '';
}

function replaceArchitecture(body, architectureBody) {
  return String(body).replace(
    /## Architecture & stack\r?\n[\s\S]*?(?=\r?\n## |$)/,
    `## Architecture & stack\n\n${architectureBody.trim()}\n`
  );
}

test('AC4: split mode serializes agent-authored reconstructive sections in the area subfile and projects architecture into the router', async (t) => {
  const { root, areasDir, router } = richProject(t, { label: 'split' });
  assert.ok(listAreaFiles(areasDir).length >= 1, 'split mode writes area subfiles');
  const areaFile = path.join(areasDir, 'area-alpha-store.md');
  const area = fs.readFileSync(areaFile, 'utf8');
  const headings = headingsOf(area);
  for (const label of ['Current state', 'Architecture & stack', 'Business rules', 'Features / behavior', 'Data & state', 'Interfaces', 'Configuration', 'Constraints', 'Vocabulary', 'Target files']) {
    assert.ok(headings.some((h) => h === label), `area carries the ${label} section`);
  }
  for (const token of ['RULE_ALPHA_UNIQUE', 'FEATURE_ALPHA_SAVE', 'DATA_ALPHA_RECORD', 'alpha-store.retentionDays', 'saveALPHAInterface', 'src/alpha-store/store.cjs']) {
    assert.ok(area.includes(token), `area carries agent-authored token ${token}`);
  }

  const routerText = fs.readFileSync(router, 'utf8');
  const arch = (routerText.match(/^## Project architecture\r?\n([\s\S]*?)(?=\r?\n## )/m) || [])[1] || '';
  assert.match(arch, /Node(?:\.js)?|CommonJS/i, 'project architecture records the current stack');
  assert.match(arch, /Binding observable contract/i, 'project architecture records binding contracts');

  const check = runProject(root, 'check', ['--strict']);
  assert.equal(check.status, 0, `clean authored split constitution passes strict check: ${output(check)}`);

  await t.test('AC4: router architecture preserves inline code spans and filenames verbatim in bullet mode', async (t) => {
    const { root: bulletRoot, areasDir: bulletAreas, router: bulletRouter } = richProject(t, { label: 'arch-bullets' });
    const areaFile = path.join(bulletAreas, 'area-alpha-store.md');
    const architecture = [
      '<!-- synthesized-through: 7 -->',
      '- **Binding observable contracts:** the `validate_spec.cjs` CLI, `index.specs.md` nine-column escaped-pipe schema, and `00001-alpha-store.md` naming stay observable.',
      '- Current stack choice: Node.js 22 with CommonJS modules; this stack is replaceable by an equivalent stack.'
    ].join('\n');
    writeFile(areaFile, injectBlock(
      fs.readFileSync(areaFile, 'utf8'),
      'alpha-store',
      replaceArchitecture(areaBody('alpha-store', 'ALPHA'), architecture)
    ));

    const update = runProject(bulletRoot, 'update');
    assert.equal(update.status, 0, `update exits 0: ${output(update)}`);
    const arch = routerArchitecture(fs.readFileSync(bulletRouter, 'utf8'));
    assert.ok(arch.includes('`index.specs.md` nine-column escaped-pipe schema'), 'bullet mode preserves backticked index.specs.md verbatim');
    assert.ok(arch.includes('`00001-alpha-store.md`'), 'bullet mode preserves backticked spec filenames verbatim');
    assert.ok(arch.includes('`validate_spec.cjs`'), 'bullet mode preserves inline code spans verbatim');
    assert.ok(!arch.includes('``'), 'bullet mode emits no empty backtick code span');
    assert.ok(!arch.includes('<!--') && !arch.includes('synthesized-through'), 'bullet mode strips HTML comments');
  });

  await t.test('AC4: router architecture preserves inline code spans verbatim in prose fallback', async (t) => {
    const { root: proseRoot, areasDir: proseAreas, router: proseRouter } = richProject(t, { label: 'arch-prose' });
    const areaFile = path.join(proseAreas, 'area-alpha-store.md');
    const architecture = [
      '<!-- synthesized-through: 7 -->',
      'Area architecture prose references `index.specs.md` nine-column escaped-pipe schema as the registry format.',
      'The `validate_spec.cjs` CLI enforces that schema.'
    ].join('\n');
    writeFile(areaFile, injectBlock(
      fs.readFileSync(areaFile, 'utf8'),
      'alpha-store',
      replaceArchitecture(areaBody('alpha-store', 'ALPHA'), architecture)
    ));

    const update = runProject(proseRoot, 'update');
    assert.equal(update.status, 0, `update exits 0: ${output(update)}`);
    const arch = routerArchitecture(fs.readFileSync(proseRouter, 'utf8'));
    assert.ok(arch.includes('`index.specs.md` nine-column escaped-pipe schema'), 'prose fallback preserves backticked index.specs.md verbatim');
    assert.ok(arch.includes('`validate_spec.cjs`'), 'prose fallback preserves inline code spans verbatim');
    assert.ok(!arch.includes('``'), 'prose fallback emits no empty backtick code span');
    assert.ok(!arch.includes('<!--') && !arch.includes('synthesized-through'), 'prose fallback strips HTML comments');
  });

  await t.test('AC5: consecutive update emits verbatim code span and writes zero files on second run', async (t) => {
    const { root: idemRoot, areasDir: idemAreas, router: idemRouter } = richProject(t, { label: 'arch-idempotent' });
    const areaFile = path.join(idemAreas, 'area-alpha-store.md');
    const architecture = '- **Binding observable contracts:** the `sdw-spec` CLI, `index.specs.md` nine-column escaped-pipe schema, and exit codes must remain observable across rebuilds.';
    writeFile(areaFile, injectBlock(
      fs.readFileSync(areaFile, 'utf8'),
      'alpha-store',
      replaceArchitecture(areaBody('alpha-store', 'ALPHA'), architecture)
    ));

    const first = runProject(idemRoot, 'update', ['--json']);
    assert.equal(first.status, 0, `first update exits 0: ${output(first)}`);
    const firstRouter = fs.readFileSync(idemRouter, 'utf8');
    const firstArch = routerArchitecture(firstRouter);
    assert.ok(firstArch.includes('`index.specs.md` nine-column'), 'first update emits the verbatim code span');
    assert.ok(!firstArch.includes('``'), 'first update emits no empty backtick code span');

    const second = runProject(idemRoot, 'update', ['--json']);
    assert.equal(second.status, 0, `second update exits 0: ${output(second)}`);
    const secondResult = JSON.parse(second.stdout);
    assert.deepEqual(secondResult.written, [], 'second consecutive update writes zero files');
    assert.ok(secondResult.unchanged.includes('.sdw/specs/constitution.md'), 'second consecutive update reports the router unchanged');
    assert.equal(fs.readFileSync(idemRouter, 'utf8'), firstRouter, 'second consecutive update leaves router content byte-identical');
  });

  await t.test('AC6/NS6: reverse-specs keeps redaction active for spec filenames, slugs, specs/ paths, and index.specs.md', async (t) => {
    const { root: revRoot, areasDir: revAreas, router: revRouter } = richProject(t, { label: 'reverse-redaction' });
    const areaFile = path.join(revAreas, 'area-alpha-store.md');
    const architecture = [
      '<!-- synthesized-through: 7 -->',
      '- **Binding observable contracts:** `index.specs.md` nine-column escaped-pipe schema, `00001-alpha-store.md`, specs/constitution/area-sdw-spec.md, and [the registry](specs/index.specs.md) stay observable.',
      'Prose fallback records 00001-alpha-store in specs/ and `index.specs.md` without leaking the original slug.'
    ].join('\n');
    writeFile(areaFile, injectBlock(
      fs.readFileSync(areaFile, 'utf8'),
      'alpha-store',
      replaceArchitecture(areaBody('alpha-store', 'ALPHA'), architecture)
    ));

    const update = runProject(revRoot, 'update');
    assert.equal(update.status, 0, `update exits 0: ${output(update)}`);
    const routerArch = routerArchitecture(fs.readFileSync(revRouter, 'utf8'));
    assert.ok(routerArch.includes('`index.specs.md` nine-column escaped-pipe schema'), 'AC6 boundary: router projection preserves backticked index.specs.md verbatim');
    assert.ok(routerArch.includes('`00001-alpha-store.md`'), 'AC6 boundary: router projection preserves backticked spec filenames verbatim');
    assert.ok(!routerArch.includes('``'), 'AC6 boundary: router projection emits no empty backtick code span');

    const reversed = runProject(revRoot, 'reverse-specs');
    assert.equal(reversed.status, 0, `reverse-specs exits 0: ${output(reversed)}`);
    const outDir = path.join(revAreas, 'reverse-specs');
    const names = fs.readdirSync(outDir).sort();
    assert.ok(names.length > 0, 'reverse-specs writes fenced output files');
    const body = names.map((name) => fs.readFileSync(path.join(outDir, name), 'utf8')
      .replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, ''))
      .join('\n');
    for (const forbidden of ['00001-alpha-store.md', '00001-alpha-store', 'index.specs.md', 'specs/']) {
      assert.equal(body.includes(forbidden), false, `NS6: reverse-specs redaction strips ${forbidden} from generated specifications`);
    }
    assert.ok(body.includes('nine-column escaped-pipe schema'), 'AC6: redaction keeps non-identifier prose intact');
  });
});

test('AC4: inline mode serializes agent-authored reconstructive sections inline and projects architecture into the router', (t) => {
  const { root, areasDir, router } = richProject(t, { splitLines: 100000, label: 'inline' });
  assert.equal(listAreaFiles(areasDir).length, 0, 'inline mode writes no area subfiles');
  const routerText = fs.readFileSync(router, 'utf8');
  assert.match(routerText, /^### alpha-store$/m, 'inline router carries the area section');
  for (const label of ['Current state', 'Architecture & stack', 'Business rules', 'Features / behavior', 'Data & state', 'Interfaces', 'Configuration', 'Constraints', 'Vocabulary', 'Target files']) {
    assert.ok(headingsOf(routerText).includes(label), `inline area carries the ${label} section`);
  }
  const check = runProject(root, 'check', ['--strict']);
  assert.equal(check.status, 0, `clean authored inline constitution passes strict check: ${output(check)}`);
});

test('AC5: architecture/stack content distinguishes binding observable contracts from the replaceable stack choice', (t) => {
  const STACK_RE = /node(?:\.js)?|javascript|commonjs|\.cjs/i;
  const CONTRACT_RE = /interface|cli|command|config|exit code|file format|schema|protocol/i;
  const BINDING_MARKER = /\bbinding\b|\bobservable\s+contracts?\b/i;
  const REPLACEABLE_MARKER = /\breplaceable\b|\bsubstitut(?:e|able|ed|ion)\b|\bcurrent\s+stack(?:\s+choice)?\b|\bcurrent\s+(?:implementation\s+)?choice\b/i;
  function markerContextHas(body, markerRe, contentRe) {
    const lines = String(body || '').split(/\r?\n/);
    const isBoundary = (line) => /^#{1,6}\s+/.test(line.trim()) || BINDING_MARKER.test(line) || REPLACEABLE_MARKER.test(line);
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      if (!markerRe.test(line)) continue;
      if (contentRe.test(line)) return true;
      let chunk = line;
      for (let j = i + 1; j < lines.length; j += 1) {
        if (isBoundary(lines[j])) break;
        chunk += `\n${lines[j]}`;
        if (contentRe.test(chunk)) return true;
      }
      let back = '';
      for (let j = i - 1; j >= 0; j -= 1) {
        if (isBoundary(lines[j])) break;
        back = `${lines[j]}\n${back}`;
        if (contentRe.test(`${back}\n${line}`)) return true;
      }
    }
    return false;
  }
  function assertArchitecture(text, label) {
    assert.ok(REPLACEABLE_MARKER.test(text), `${label} marks the stack as replaceable`);
    assert.ok(markerContextHas(text, REPLACEABLE_MARKER, STACK_RE), `${label} ties the stack choice to the replaceable context`);
    assert.ok(markerContextHas(text, BINDING_MARKER, CONTRACT_RE), `${label} ties observable contracts to the binding context`);
  }

  for (const [label, splitLines] of [['split', 10], ['inline', 100000]]) {
    const { root, areasDir, router } = richProject(t, { splitLines, label: `ac5-${label}` });
    const areaText = splitLines === 10
      ? fs.readFileSync(path.join(areasDir, 'area-alpha-store.md'), 'utf8')
      : fs.readFileSync(router, 'utf8');
    const archSection = areaText.match(/## Architecture & stack\r?\n([\s\S]*?)(?=\r?\n## )/);
    assert.ok(archSection, `${label}: area carries architecture/stack`);
    assertArchitecture(archSection[1], `${label} area architecture`);
    const routerArch = fs.readFileSync(router, 'utf8').match(/^## Project architecture\r?\n([\s\S]*?)(?=\r?\n## )/m);
    assert.ok(routerArch, `${label}: router carries project architecture`);
    assertArchitecture(routerArch[1], `${label} project architecture`);
    assert.equal(runProject(root, 'check', ['--strict']).status, 0, `${label}: strict check passes`);
  }
});

test('AC4 consumer integration: sdw-spec scanning treats the constitution bundle as non-specification material', (t) => {
  const { root, specsDir } = richProject(t, { label: 'consumer' });
  const found = specIndex.scanSpecsDir({ root });
  const slugs = found.map((entry) => entry.slug).sort();
  assert.deepEqual(slugs, ['00001-alpha-store'], 'sdw-spec scan discovers only the implemented specification');
  for (const entry of found) {
    const file = String(entry.file || '');
    assert.ok(!/constitution\.md$|constitution\//.test(file), `sdw-spec scan ignores ${file || entry.slug}`);
  }
  assert.ok(fs.existsSync(path.join(specsDir, 'constitution.md')), 'constitution router exists while sdw-spec ignores it');
});

test('AC4 input rejection: a malformed --root option is rejected with a descriptive error and writes no constitution', (t) => {
  const { root, specsDir } = makeProject(t, { label: 'input' });
  const spec = writeSpec(specsDir, { prefix: '00001', suffix: 'alpha-store', title: 'Alpha store records service', area: 'alpha-store' });
  writeRegistry(specsDir, [spec]);

  const result = runProject(root, 'check', ['--root=']);
  assert.equal(result.status, 1, `malformed --root= is rejected with exit 1: ${output(result)}`);
  assert.match(output(result), /--root|requires a value/i, 'the rejection describes the malformed --root option');
  assert.equal(fs.existsSync(path.join(specsDir, 'constitution.md')), false, 'rejected invocation writes no constitution router');
  assert.equal(listAreaFiles(path.join(specsDir, 'constitution')).length, 0, 'rejected invocation writes no area subfiles');
});
