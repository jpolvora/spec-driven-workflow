'use strict';

// 00166 constitution gate safety: warning-vs-strict checks, read-only check,
// atomic stdlib-only root-confined writes, disabled no-op, and the delivery
// hook on an agent-authored strict-clean bundle. The reconstructive sections
// live in the agent-state block; no specification body is parsed.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { builtinModules } = require('node:module');

const sdwProject = require('../skills/sdw-project/scripts/sdw_project.cjs');
const sdwShipPr = require('../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');
const { canonicalSpec } = require('./fixtures/canonical_spec.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');
const PROJECT_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-project', 'scripts', 'sdw_project.cjs');
const PAST = new Date('2020-01-01T00:00:00.000Z');
const RICH_AREA = 'alpha-store';

function makeRoot(t, label) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), `sdw-00166-gate-${label}-`));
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

function runProject(root, subcommand, args = []) {
  return spawnSync(process.execPath, [PROJECT_SCRIPT, subcommand, '--root', root, ...args], {
    cwd: root,
    encoding: 'utf8'
  });
}

function makePlainProject(t, { constitution = { enabled: true, splitLines: 10 }, label = 'plain' } = {}) {
  const root = makeRoot(t, label);
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  writeJson(path.join(root, '.sdw', 'config.json'), {
    specsDir: '{projectRoot}/.sdw/specs',
    constitution
  });
  return { root, specsDir, areasDir: path.join(specsDir, 'constitution') };
}

function writeSpec(specsDir, { prefix, suffix, title, acs, area = RICH_AREA }) {
  const slug = `${prefix}-${suffix}`;
  const content = canonicalSpec({
    id: prefix,
    slug,
    title,
    source: 'local',
    status: 'implemented',
    specDate: '2026-01-01',
    acs,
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

function walkFiles(dir, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, acc);
    else if (entry.isFile()) acc.push(full);
  }
  return acc;
}

function snapshotTree(root) {
  const map = new Map();
  for (const file of walkFiles(root)) map.set(path.relative(root, file), fs.readFileSync(file, 'utf8'));
  return map;
}

function warningLines(proc) {
  return output(proc).split(/\r?\n/).filter((line) => /^warning:\s/.test(line.trim()));
}

function driftLines(proc) {
  return output(proc).split(/\r?\n/).filter((line) => /^drift:\s/.test(line.trim()));
}

function parseJsonOutput(proc) {
  return JSON.parse(String(proc.stdout || '').trim());
}

function replaceLevel2Section(content, heading, body) {
  const lines = String(content).split(/\r?\n/);
  const start = lines.findIndex((line) => line.trim() === `## ${heading}`);
  assert.ok(start >= 0, `section "## ${heading}" exists in fixture`);
  let end = start + 1;
  while (end < lines.length && !/^##\s+/.test(lines[end]) && !/^<!--\s*\/sdw-constitution:managed/.test(lines[end].trim())) end += 1;
  return [...lines.slice(0, start + 1), '', body, '', ...lines.slice(end)].join('\n');
}

function stampPast(files) {
  for (const file of files) fs.utimesSync(file, PAST, PAST);
}

function richAreaBody() {
  return `## Current state
Alpha store keeps per-account alpha records available to the product.

## Architecture & stack
- Current stack choice: Node.js 22 with CommonJS \`.cjs\` modules; this stack is replaceable by an equivalent stack.
- Binding observable contract: CLI \`sdw-alpha run --dry-run\`, config key \`alpha.retentionDays\`, interface \`saveAlphaInterface\`, and exit code \`17\` stay observable.

## Business rules
- Rule RULE_ALPHA_UNIQUE: every stored alpha key stays unique and duplicates are rejected before persistence.

## Features / behavior
- Feature FEATURE_ALPHA_SAVE: saving an alpha record validates then persists it atomically.

## Data & state
- State DATA_ALPHA_RECORD: an alpha record stores key, value and createdAt per account.

## Interfaces
- Interface \`saveAlphaInterface\` persists one alpha record.
- CLI \`sdw-alpha run --dry-run\` checks alpha readiness.
- Exit code \`17\` reports alpha drift.

## Configuration
- Config key \`alpha.retentionDays\` (default: \`30\`) configures the alpha retention window.

## Constraints
- Constraint CONSTRAINT_ALPHA_STDLIB: uses the Node.js standard library only with no runtime dependencies.

## Vocabulary
- Term VOCAB_ALPHA_RECORD: "alpha record" means one persisted per-account entry.

## Target files
- \`src/alpha/store.cjs\`
- \`bin/sdw-alpha.cjs\``;
}

function writeRichCode(root) {
  writeFile(path.join(root, 'src', 'alpha', 'store.cjs'), `'use strict';

const DEFAULTS = { 'alpha.retentionDays': 30 };

function saveAlphaInterface(record, config) {
  const value = config['alpha.retentionDays'] ?? DEFAULTS['alpha.retentionDays'];
  return { record, value };
}

module.exports = { saveAlphaInterface };
`);
  writeFile(path.join(root, 'bin', 'sdw-alpha.cjs'), `#!/usr/bin/env node
'use strict';

function main(argv) {
  if (argv.includes('--dry-run')) return 0;
  if (argv.includes('--drift')) process.exit(17);
  return 0;
}

process.exitCode = main(process.argv.slice(2));
`);
}

function injectAgentBlock(file, area, body, synthesizedThrough = 1) {
  const content = fs.readFileSync(file, 'utf8');
  const block = [
    `<!-- sdw-constitution:agent-state area:${area} -->`,
    `<!-- synthesized-through: ${synthesizedThrough} -->`,
    body.trim(),
    '<!-- /sdw-constitution:agent-state -->'
  ].join('\n');
  const pattern = new RegExp(`<!-- sdw-constitution:agent-state area:${area} -->[\\s\\S]*?<!-- \\/sdw-constitution:agent-state -->`);
  const next = content.replace(pattern, () => block);
  assert.notEqual(next, content, `agent-state block injected into ${path.basename(file)}`);
  fs.writeFileSync(file, next, 'utf8');
  return block;
}

function initRichProject(root, { splitLines = 10, authorArea = true, constitution = null } = {}) {
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  writeJson(path.join(root, '.sdw', 'config.json'), {
    specsDir: '{projectRoot}/.sdw/specs',
    constitution: constitution || { enabled: true, splitLines }
  });
  writeJson(path.join(root, 'package.json'), {
    name: 'constitution-fixture',
    version: '1.0.0',
    engines: { node: '>=22' },
    dependencies: {}
  });
  writeRichCode(root);
  const spec = writeSpec(specsDir, {
    prefix: '00001',
    suffix: RICH_AREA,
    title: `Alpha store ${RICH_AREA} service`,
    acs: ['The system shall save alpha records with marker ALPHA_AC_SAVE_00166.']
  });
  writeRegistry(specsDir, [spec]);
  if (authorArea) {
    const result = runProject(root, 'bootstrap');
    assert.equal(result.status, 0, `fixture bootstrap exits 0: ${output(result)}`);
    const areaFile = path.join(specsDir, 'constitution', `area-${RICH_AREA}.md`);
    if (fs.existsSync(areaFile)) injectAgentBlock(areaFile, RICH_AREA, richAreaBody(), 1);
    else injectAgentBlock(path.join(specsDir, 'constitution.md'), RICH_AREA, richAreaBody(), 1);
    const rebuilt = runProject(root, 'bootstrap');
    assert.equal(rebuilt.status, 0, `fixture rebuild exits 0: ${output(rebuilt)}`);
  }
  return { root, specsDir, areasDir: path.join(specsDir, 'constitution'), spec };
}

function makeRichProject(t, options = {}) {
  const root = makeRoot(t, options.label || 'rich');
  return initRichProject(root, options);
}

// ---------- AC6: default warnings vs --strict failures ----------

test('AC6: a clean agent-authored constitution passes default and --strict checks with exit 0 and no warnings', (t) => {
  const { root } = makeRichProject(t, { label: 'clean' });

  const check = runProject(root, 'check');
  assert.equal(check.status, 0, `default check exits 0 on clean constitution: ${output(check)}`);
  assert.deepEqual(warningLines(check), [], 'clean constitution emits no warnings');
  assert.deepEqual(driftLines(check), [], 'clean constitution emits no drift');
  assert.match(output(check), /passed/i, 'default check reports success');

  const strict = runProject(root, 'check', ['--strict']);
  assert.equal(strict.status, 0, `strict check exits 0 on clean constitution: ${output(strict)}`);
  assert.deepEqual(warningLines(strict), [], 'strict clean check emits no warnings');
  assert.deepEqual(driftLines(strict), [], 'strict clean check emits no drift');

  const jsonDefault = runProject(root, 'check', ['--json']);
  assert.equal(jsonDefault.status, 0, `default check --json exits 0: ${output(jsonDefault)}`);
  assert.equal(parseJsonOutput(jsonDefault).code, 0, 'default --json code is 0');
  assert.deepEqual(parseJsonOutput(jsonDefault).warnings, [], 'default --json warnings are empty');

  const jsonStrict = runProject(root, 'check', ['--strict', '--json']);
  assert.equal(jsonStrict.status, 0, `strict check --json exits 0: ${output(jsonStrict)}`);
  assert.equal(parseJsonOutput(jsonStrict).code, 0, 'strict --json code is 0');
  assert.deepEqual(parseJsonOutput(jsonStrict).warnings, [], 'strict --json warnings are empty');
});

test('AC6: check without --strict warns on missing reconstructive sections without failing, and --strict fails on the same warnings', (t) => {
  const { root, specsDir } = makeRichProject(t, { label: 'missing', authorArea: false });
  assert.equal(runProject(root, 'bootstrap').status, 0, 'bootstrap exits 0');
  const areaFile = path.join(specsDir, 'constitution', `area-${RICH_AREA}.md`);
  injectAgentBlock(areaFile, RICH_AREA, '## Current state\nAlpha store keeps per-account records available.\n', 1);

  const check = runProject(root, 'check');
  assert.equal(check.status, 0, `default check reports missing sections as warnings without failing: ${output(check)}`);
  const warnings = warningLines(check);
  assert.ok(warnings.length > 0, `default check emits warnings: ${output(check)}`);
  assert.match(warnings.join('\n'), new RegExp(RICH_AREA), 'warning names the affected area');
  assert.match(warnings.join('\n'), /business\s+rules?/i, 'warning names a missing reconstructive section');
  assert.match(warnings.join('\n'), /missing/i, 'warnings identify the section as missing');
  assert.deepEqual(driftLines(check), [], 'the authored current-state block has no drift');

  const strict = runProject(root, 'check', ['--strict']);
  assert.equal(strict.status, 1, `strict check fails on missing reconstructive sections: ${output(strict)}`);
  assert.deepEqual(warningLines(strict), warnings, 'strict check reports the same warnings');
  assert.deepEqual(driftLines(strict), [], 'strict failure is raised by warnings, not drift');
  assert.doesNotMatch(output(strict), /constitution check passed/i, 'strict check does not report success');
});

test('AC6: check --strict fails on placeholder-only reconstructive sections while default check warns without failing', (t) => {
  const { root, specsDir } = makeRichProject(t, { label: 'placeholder' });
  const areaFile = path.join(specsDir, 'constitution', `area-${RICH_AREA}.md`);
  const routerFile = path.join(specsDir, 'constitution.md');
  writeFile(areaFile, replaceLevel2Section(fs.readFileSync(areaFile, 'utf8'), 'Business rules', 'TBD'));
  writeFile(routerFile, replaceLevel2Section(fs.readFileSync(routerFile, 'utf8'), 'Project architecture', 'TBD'));

  const check = runProject(root, 'check');
  assert.equal(check.status, 0, `default check warns on placeholder-only sections without failing: ${output(check)}`);
  const warnings = warningLines(check);
  assert.ok(warnings.length > 0, `default check emits placeholder warnings: ${output(check)}`);
  assert.match(warnings.join('\n'), /placeholder/i, 'default warnings identify placeholder-only content');
  assert.match(warnings.join('\n'), /business\s+rules?/i, 'area placeholder warning names business rules');
  assert.match(warnings.join('\n'), /project[- ]level architecture/i, 'project placeholder warning names project-level architecture');
  assert.deepEqual(driftLines(check), [], 'placeholder fixture has no drift');

  const strict = runProject(root, 'check', ['--strict']);
  assert.equal(strict.status, 1, `strict check fails on placeholder-only sections: ${output(strict)}`);
  assert.deepEqual(warningLines(strict), warnings);
  assert.match(output(strict), /placeholder/i);
});

test('AC6: check --strict still fails on drift and stays a disabled no-op exit 0', (t) => {
  const { root, specsDir } = makeRichProject(t, { label: 'drift' });
  const beta = writeSpec(specsDir, {
    prefix: '00002',
    suffix: 'beta-worker',
    title: 'Beta worker service',
    area: 'beta-worker',
    acs: ['The system shall drain queued beta jobs.']
  });
  writeRegistry(specsDir, [
    { prefix: '00001', slug: `00001-${RICH_AREA}`, title: `Alpha store ${RICH_AREA} service`, status: 'completed', specDate: '2026-01-01' },
    beta
  ]);

  const strictDrift = runProject(root, 'check', ['--strict']);
  assert.equal(strictDrift.status, 1, `strict check exits 1 on drift: ${output(strictDrift)}`);
  assert.ok(driftLines(strictDrift).some((line) => line.includes(beta.slug)), 'strict drift output names the unfolded specification');
  assert.match(output(strictDrift), /missing from (the )?ledger/i, 'strict drift output describes ledger drift');

  const disabled = makePlainProject(t, { constitution: { enabled: false }, label: 'disabled' });
  const disabledSpec = writeSpec(disabled.specsDir, {
    prefix: '00001', suffix: RICH_AREA, title: 'Disabled alpha store service', acs: ['The system shall exist.']
  });
  writeRegistry(disabled.specsDir, [disabledSpec]);
  for (const args of [[], ['--strict']]) {
    const result = runProject(disabled.root, 'check', args);
    assert.equal(result.status, 0, `disabled check ${args.join(' ')} exits 0: ${output(result)}`);
    assert.match(output(result), /skipped: disabled/);
  }
  assert.equal(fs.existsSync(path.join(disabled.specsDir, 'constitution.md')), false, 'disabled strict check writes no router');
});

test('AC6 input rejection: check --strict rejects invalid constitution config and malformed --root with descriptive errors, writing nothing', (t) => {
  const { root, specsDir } = makePlainProject(t, { constitution: { enabled: 'yes' }, label: 'input' });
  const spec = writeSpec(specsDir, { prefix: '00001', suffix: RICH_AREA, title: 'Input rejection alpha store service', acs: ['The system shall exist.'] });
  writeRegistry(specsDir, [spec]);

  const invalidConfig = runProject(root, 'check', ['--strict']);
  assert.equal(invalidConfig.status, 1, `strict check exits 1 on invalid constitution config: ${output(invalidConfig)}`);
  assert.match(output(invalidConfig), /constitution\.enabled/, 'the rejection names constitution.enabled');

  const malformedRoot = runProject(root, 'check', ['--strict', '--root=']);
  assert.equal(malformedRoot.status, 1, `malformed --root= is rejected with exit 1: ${output(malformedRoot)}`);
  assert.match(output(malformedRoot), /--root|requires a value/i, 'the rejection describes the malformed --root option');

  assert.equal(fs.existsSync(path.join(specsDir, 'constitution.md')), false, 'rejected check --strict invocations write no router');
  assert.equal(listAreaFiles(path.join(specsDir, 'constitution')).length, 0, 'rejected check --strict invocations write no area subfiles');
});

// ---------- AC7: atomic, standard-library-only, root-confined writes ----------

test('AC7: constitution writes are atomic temp-file-plus-rename, Node.js standard-library-only, and leave no temp files', (t) => {
  const source = fs.readFileSync(PROJECT_SCRIPT, 'utf8');
  const builtins = new Set(builtinModules.flatMap((m) => [m, m.replace(/^node:/, '')]));
  const requires = [...source.matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1]);
  assert.ok(requires.length > 0, 'sdw_project.cjs explicitly loads its modules');
  for (const specifier of requires) assert.ok(builtins.has(specifier), `require("${specifier}") is a Node.js standard library module`);
  assert.match(source, /renameSync/);
  assert.match(source, /\.tmp-/);

  for (const [label, splitLines] of [['split', 10], ['inline', 100000]]) {
    const { root, specsDir, areasDir } = makeRichProject(t, { splitLines, label: `atomic-${label}` });
    const bootstrap = runProject(root, 'bootstrap');
    assert.equal(bootstrap.status, 0, `${label}: bootstrap exits 0: ${output(bootstrap)}`);
    const managed = [path.join(specsDir, 'constitution.md'), ...listAreaFiles(areasDir)];
    if (label === 'split') assert.ok(listAreaFiles(areasDir).length >= 1);
    else assert.equal(listAreaFiles(areasDir).length, 0);
    for (const file of managed) {
      const content = fs.readFileSync(file, 'utf8');
      assert.ok(content.includes('<!-- /sdw-constitution:managed -->'), `${label}: ${path.basename(file)} is complete`);
    }
    assert.deepEqual(walkFiles(root).filter((file) => path.basename(file).includes('.tmp-')), [], `${label}: no temp files remain`);
  }
});

test('AC7: a failed rename during update leaves every existing constitution file byte-identical', (t) => {
  const { root, specsDir, areasDir } = makeRichProject(t, { label: 'failed-rename' });
  const beta = writeSpec(specsDir, {
    prefix: '00002', suffix: 'beta-worker', title: 'Beta worker service', area: 'beta-worker',
    acs: ['The system shall drain queued beta jobs.']
  });
  writeRegistry(specsDir, [
    { prefix: '00001', slug: `00001-${RICH_AREA}`, title: `Alpha store ${RICH_AREA} service`, status: 'completed', specDate: '2026-01-01' },
    beta
  ]);
  const before = new Map();
  for (const file of [path.join(specsDir, 'constitution.md'), ...listAreaFiles(areasDir)]) {
    before.set(file, fs.readFileSync(file, 'utf8'));
  }
  const originalRenameSync = fs.renameSync;
  const originalConsoleError = console.error;
  let renameAttempts = 0;
  let code;
  fs.renameSync = () => {
    renameAttempts += 1;
    throw new Error('simulated rename failure');
  };
  console.error = () => {};
  try {
    code = sdwProject.main(['update', '--spec', beta.slug, '--root', root]);
  } finally {
    fs.renameSync = originalRenameSync;
    console.error = originalConsoleError;
  }
  assert.equal(code, 1, 'the failed update reports failure with exit code 1');
  assert.ok(renameAttempts >= 1, 'the write path attempted an atomic rename');
  for (const [file, content] of before) {
    assert.equal(fs.readFileSync(file, 'utf8'), content, `${path.basename(file)} stays byte-identical after the failed rename`);
  }
  assert.equal(fs.existsSync(path.join(areasDir, 'area-beta-worker.md')), false, 'a failed rename leaves no partial target file');
});

test('AC7: enabled constitution writes stay inside the project root (split, inline, custom in-root paths)', (t) => {
  for (const [label, constitution] of [
    ['split', { enabled: true, splitLines: 10 }],
    ['inline', { enabled: true, splitLines: 100000 }],
    ['custom-inside', { enabled: true, splitLines: 10, file: '{projectRoot}/docs/constitution.md', areasDir: '{projectRoot}/docs/areas' }]
  ]) {
    const parent = makeRoot(t, `inside-parent-${label}`);
    const root = path.join(parent, 'project');
    fs.mkdirSync(root, { recursive: true });
    const sentinel = path.join(parent, 'outside-sentinel.txt');
    writeFile(sentinel, 'SENTINEL_SHOULD_NOT_CHANGE\n');
    const parentEntriesBefore = fs.readdirSync(parent).sort();

    const { specsDir } = initRichProject(root, { constitution, authorArea: false });
    const bootstrap = runProject(root, 'bootstrap');
    assert.equal(bootstrap.status, 0, `${label}: bootstrap exits 0: ${output(bootstrap)}`);

    const beta = writeSpec(specsDir, {
      prefix: '00002', suffix: 'beta-worker', title: 'Beta worker service', area: 'beta-worker',
      acs: ['The system shall drain queued beta jobs.']
    });
    writeRegistry(specsDir, [
      { prefix: '00001', slug: `00001-${RICH_AREA}`, title: `Alpha store ${RICH_AREA} service`, status: 'completed', specDate: '2026-01-01' },
      beta
    ]);
    const update = runProject(root, 'update', ['--spec', beta.slug]);
    assert.equal(update.status, 0, `${label}: update exits 0: ${output(update)}`);

    assert.deepEqual(fs.readdirSync(parent).sort(), parentEntriesBefore, `${label}: nothing is created outside the project root`);
    assert.equal(fs.readFileSync(sentinel, 'utf8'), 'SENTINEL_SHOULD_NOT_CHANGE\n', `${label}: outside sibling is untouched`);
    const rootReal = fs.realpathSync(root);
    for (const file of walkFiles(root)) {
      const rel = path.relative(rootReal, fs.realpathSync(file));
      assert.ok(rel && !rel.startsWith('..') && !path.isAbsolute(rel), `${label}: written file ${file} resolves inside the project root`);
    }
    const routerFile = constitution.file
      ? path.resolve(root, constitution.file.replace('{projectRoot}', root).replace('{specsDir}', specsDir))
      : path.join(specsDir, 'constitution.md');
    const router = fs.readFileSync(routerFile, 'utf8');
    for (const match of router.matchAll(/\]\(([^)]+\.md)(?:#[^)]*)?\)/g)) {
      const rel = path.relative(rootReal, fs.realpathSync(path.resolve(path.dirname(routerFile), match[1])));
      assert.ok(rel && !rel.startsWith('..') && !path.isAbsolute(rel), `${label}: router link ${match[1]} resolves inside the project root`);
    }
  }
});

test('AC7 input rejection: constitution file/areasDir parent-traversal and symlink escapes are rejected before any write', (t) => {
  for (const [label, constitution] of [
    ['file-parent-escape', { enabled: true, splitLines: 10, file: '{projectRoot}/../escaped-router.md' }],
    ['areas-parent-escape', { enabled: true, splitLines: 10, file: '{specsDir}/constitution.md', areasDir: '{projectRoot}/../escaped-areas' }],
    ['areas-symlink-escape', { enabled: true, splitLines: 10, file: '{specsDir}/constitution.md', areasDir: '{projectRoot}/escape-link/areas' }],
    ['file-symlink-escape', { enabled: true, splitLines: 10, file: '{projectRoot}/escape-link/constitution.md' }]
  ]) {
    const parent = makeRoot(t, `escape-parent-${label}`);
    const root = path.join(parent, 'project');
    fs.mkdirSync(root, { recursive: true });
    const { specsDir } = initRichProject(root, { authorArea: false });
    const outside = path.join(parent, 'outside');
    fs.mkdirSync(outside, { recursive: true });
    if (label.includes('symlink')) fs.symlinkSync(outside, path.join(root, 'escape-link'), 'dir');
    const configPath = path.join(root, '.sdw', 'config.json');
    const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    config.constitution = constitution;
    writeJson(configPath, config);
    for (const [subcommand, args] of [['bootstrap', []], ['update', []]]) {
      const result = runProject(root, subcommand, args);
      assert.equal(result.status, 1, `${label}: ${subcommand} exits 1 on escaped constitution paths: ${output(result)}`);
      assert.match(output(result), /outside the project root/i, `${label}: ${subcommand} rejects the escaped config`);
      assert.match(output(result), label.startsWith('areas-') ? /constitution\.areasDir/ : /constitution\.file/, `${label}: names the escaped key`);
    }
    assert.deepEqual(fs.readdirSync(outside), [], `${label}: nothing is written outside the project root`);
    assert.equal(fs.existsSync(path.join(specsDir, 'constitution.md')), false, `${label}: no router is written inside the root`);
  }
});

test('AC7: while constitution.enabled is false, bootstrap/update/check --strict exit 0 and write nothing anywhere', (t) => {
  const { root, specsDir } = makePlainProject(t, { constitution: { enabled: false }, label: 'disabled-write' });
  const spec = writeSpec(specsDir, { prefix: '00001', suffix: RICH_AREA, title: 'Disabled alpha store service', acs: ['The system shall exist.'] });
  writeRegistry(specsDir, [spec]);
  const before = snapshotTree(root);
  for (const [subcommand, args] of [['bootstrap', []], ['update', []], ['update', ['--spec', spec.slug]], ['check', []], ['check', ['--strict']]]) {
    const result = runProject(root, subcommand, args);
    assert.equal(result.status, 0, `disabled ${subcommand} ${args.join(' ')} exits 0: ${output(result)}`);
    assert.match(output(result), /skipped: disabled/);
  }
  const after = snapshotTree(root);
  assert.deepEqual([...after.keys()].sort(), [...before.keys()].sort(), 'no files are created or removed while disabled');
  for (const [file, content] of before) assert.equal(after.get(file), content, `${file} is byte-identical while disabled`);
  assert.equal(fs.existsSync(path.join(specsDir, 'constitution.md')), false);
});

test('AC7: check and check --strict are read-only, even when they fail on warnings', (t) => {
  const { root, specsDir, areasDir } = makeRichProject(t, { label: 'readonly', authorArea: false });
  assert.equal(runProject(root, 'bootstrap').status, 0);
  injectAgentBlock(path.join(areasDir, `area-${RICH_AREA}.md`), RICH_AREA, '## Current state\nAlpha store keeps records available.\n', 1);
  const files = [path.join(root, '.sdw', 'config.json'), ...walkFiles(specsDir)];
  const before = new Map(files.map((file) => [file, fs.readFileSync(file, 'utf8')]));
  stampPast(files);

  const check = runProject(root, 'check');
  assert.equal(check.status, 0, `default read-only check exits 0 with warnings: ${output(check)}`);
  const strict = runProject(root, 'check', ['--strict']);
  assert.equal(strict.status, 1, `strict read-only check exits 1 on the warnings: ${output(strict)}`);

  for (const file of files) {
    assert.equal(fs.statSync(file).mtime.getTime(), PAST.getTime(), `${path.basename(file)} mtime is unchanged by check`);
    assert.equal(fs.readFileSync(file, 'utf8'), before.get(file), `${path.basename(file)} content is unchanged by check`);
  }
  assert.deepEqual(walkFiles(root).filter((file) => path.basename(file).includes('.tmp-')), []);
  assert.equal(listAreaFiles(areasDir).length, 1, 'check does not create or remove area subfiles');
});

// ---------- Consumer integration (sdw-ship-pr delivery hook) ----------

test('AC6/AC7 consumer integration: the enabled sdw-ship-pr constitution hook delivers a strict-clean bundle confined to the project root', async (t) => {
  const parent = makeRoot(t, 'ship-parent');
  const root = path.join(parent, 'project');
  fs.mkdirSync(root, { recursive: true });
  const { specsDir, spec } = initRichProject(root, { label: 'ship' });
  const config = {
    specsDir: '{projectRoot}/.sdw/specs',
    scmProvider: 'none',
    pushDelivery: false,
    scmCodeReviewEnabled: false,
    requiredBuild: false,
    runAllTests: false,
    securityChecksEnabled: false,
    constitution: { enabled: true, splitLines: 10 }
  };
  writeJson(path.join(root, '.sdw', 'config.json'), config);
  const installedDir = path.join(root, '.agents', 'skills');
  fs.mkdirSync(installedDir, { recursive: true });
  fs.symlinkSync(path.join(REPO_ROOT, 'skills', 'sdw-project'), path.join(installedDir, 'sdw-project'), 'dir');
  const parentEntriesBefore = fs.readdirSync(parent).sort();

  const report = await sdwShipPr.runShipPr({
    projectRoot: root,
    config,
    head: 'develop',
    base: 'master',
    spec: spec.slug,
    json: true
  });
  const row = (report.prePrBoard || []).find((r) => r.check === 'constitution');
  assert.ok(row, 'prePrBoard carries a constitution row');
  assert.equal(row.status, 'pass', `the constitution hook passes after updating the delivered spec: ${row.evidence}`);

  const strict = runProject(root, 'check', ['--strict']);
  assert.equal(strict.status, 0, `the hook-delivered constitution passes strict check: ${output(strict)}`);
  assert.deepEqual(warningLines(strict), [], 'the hook-delivered constitution emits no reconstructive warnings');
  assert.deepEqual(fs.readdirSync(parent).sort(), parentEntriesBefore, 'the hook writes nothing outside the project root');
  const rootReal = fs.realpathSync(root);
  for (const file of walkFiles(root)) {
    if (file.includes(`${path.sep}.agents${path.sep}`)) continue;
    const rel = path.relative(rootReal, fs.realpathSync(file));
    assert.ok(rel && !rel.startsWith('..') && !path.isAbsolute(rel), `hook-written file ${file} stays inside the project root`);
  }
  assert.ok(fs.existsSync(path.join(specsDir, 'constitution.md')), 'the hook writes the router inside the project root');
  assert.deepEqual(walkFiles(root).filter((file) => path.basename(file).includes('.tmp-')), []);

  await t.test('prose-hygiene: raw AC bullets and duplicate bullets warn by default and fail under --strict', () => {
    const prose = makeRichProject(t, { label: 'prose-hygiene', authorArea: true });
    assert.equal(runProject(prose.root, 'bootstrap').status, 0);
    const cleanStrict = runProject(prose.root, 'check', ['--strict']);
    assert.equal(cleanStrict.status, 0, `clean human prose passes strict check: ${output(cleanStrict)}`);
    assert.deepEqual(warningLines(cleanStrict), []);

    const areaFile = path.join(prose.areasDir, `area-${RICH_AREA}.md`);
    const areaText = fs.readFileSync(areaFile, 'utf8');
    const blockMatch = areaText.match(/<!-- synthesized-through:\s*\d+\s*-->\r?\n([\s\S]*?)<!-- \/sdw-constitution:agent-state -->/);
    assert.ok(blockMatch, 'expected existing agent-state body');
    const baseBody = blockMatch[1].trim();
    const dirtyBody = [
      baseBody,
      '- AC1: The system shall persist alpha records with retention metadata.',
      '- Criterion 2: Duplicate rule text that is definitely longer than forty characters in total.',
      '- Duplicate rule text that is definitely longer than forty characters in total.'
    ].join('\n');
    const duplicateOnly = [
      baseBody,
      '- Duplicate rule text that is definitely longer than forty characters in total.',
      '- Duplicate rule text that is definitely longer than forty characters in total.'
    ].join('\n');
    injectAgentBlock(areaFile, RICH_AREA, `${dirtyBody}\n- AC2: Another copied acceptance criterion bullet line.`, 1);

    const warnOnly = runProject(prose.root, 'check');
    assert.equal(warnOnly.status, 0, `default check stays exit 0 with prose-hygiene warnings: ${output(warnOnly)}`);
    const lines = warningLines(warnOnly);
    assert.ok(lines.some((line) => /prose-hygiene:.*raw AC bullet/i.test(line)), `expected raw AC warning, got: ${lines.join('\n')}`);
    assert.ok(lines.some((line) => /prose-hygiene:.*duplicate bullet/i.test(line)), `expected duplicate warning, got: ${lines.join('\n')}`);

    const strictFail = runProject(prose.root, 'check', ['--strict']);
    assert.equal(strictFail.status, 1, `strict check fails on prose-hygiene warnings: ${output(strictFail)}`);

    injectAgentBlock(areaFile, RICH_AREA, duplicateOnly, 1);
    const dupCheck = runProject(prose.root, 'check');
    assert.ok(warningLines(dupCheck).some((line) => /prose-hygiene:.*duplicate bullet/i.test(line)));
    assert.ok(!warningLines(dupCheck).some((line) => /prose-hygiene:.*raw AC bullet/i.test(line)));
  });

  await t.test('render-html: consumer projects render standalone collapsible HTML inside root and reject escapes', () => {
    const htmlProj = makeRichProject(t, { label: 'render-html', authorArea: true });
    assert.equal(runProject(htmlProj.root, 'bootstrap').status, 0);
    const defaultRun = runProject(htmlProj.root, 'render-html');
    assert.equal(defaultRun.status, 0, `render-html default exits 0: ${output(defaultRun)}`);
    const defaultHtmlPath = path.join(htmlProj.specsDir, 'constitution.html');
    assert.ok(fs.existsSync(defaultHtmlPath), 'default output lands at {fileDir}/constitution.html');
    const html = fs.readFileSync(defaultHtmlPath, 'utf8');
    assert.match(html, /<title>Product Constitution — constitution-fixture<\/title>/, 'uses package.json name in title');
    assert.match(html, /prefers-color-scheme:\s*light/, 'standalone HTML ships built-in light/dark defaults');
    assert.doesNotMatch(html, /assets\/css\/style\.css/, 'standalone HTML does not reference missing site stylesheet');
    assert.match(html, /class="toc-toggle"/, 'includes hierarchical +/- toggle button');
    assert.match(html, /class="toc-subtopic"/, 'includes nested subtopic links');

    const escapeRun = runProject(htmlProj.root, 'render-html', ['--out', '../escaped-constitution.html']);
    assert.equal(escapeRun.status, 1, 'render-html refuses --out outside project root');
    assert.match(output(escapeRun), /outside the project root/i);
  });

  await t.test('constitution.strict: sdw-ship-pr hook fails on prose-hygiene warnings when strict is true', async () => {
    const strictProj = makeRichProject(t, { label: 'strict-hook', authorArea: true });
    const config = {
      specsDir: '{projectRoot}/.sdw/specs',
      scmProvider: 'none',
      pushDelivery: false,
      scmCodeReviewEnabled: false,
      requiredBuild: false,
      runAllTests: false,
      securityChecksEnabled: false,
      constitution: { enabled: true, splitLines: 10, strict: true }
    };
    writeJson(path.join(strictProj.root, '.sdw', 'config.json'), config);
    const areaFile = path.join(strictProj.areasDir, `area-${RICH_AREA}.md`);
    const areaText = fs.readFileSync(areaFile, 'utf8');
    const blockMatch = areaText.match(/<!-- synthesized-through:\s*\d+\s*-->\r?\n([\s\S]*?)<!-- \/sdw-constitution:agent-state -->/);
    assert.ok(blockMatch);
    injectAgentBlock(areaFile, RICH_AREA, `${blockMatch[1].trim()}\n- AC1: Raw copied bullet must fail strict hook.`, 1);

    await assert.rejects(
      () => sdwShipPr.runShipPr({
        projectRoot: strictProj.root,
        config,
        head: 'develop',
        base: 'master',
        spec: strictProj.spec.slug,
        json: true
      }),
      /prose-hygiene|constitution gate failed/i,
      'strict constitution hook fails closed on prose-hygiene warning'
    );
  });
});
