'use strict';

// 00166 constitution body independence: the script folds only frontmatter
// metadata, ledger rows, and area-owned agent-state prose. Specification body
// headings, requirements, criteria, and surfaces never fold into the
// constitution; code evidence confirms only surfaces the constitution itself
// declares in an agent-authored area body.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const { canonicalSpec } = require('./fixtures/canonical_spec.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');
const PROJECT_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-project', 'scripts', 'sdw_project.cjs');

function makeRoot(t, label) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), `sdw-00166-recon-core-${label}-`));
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

function makeProject(t, { splitLines = 10, label = 'core' } = {}) {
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

function writeSpec(specsDir, { prefix, suffix, title, area, acs = ['The system shall save alpha records.'] }) {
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

function constitutionFiles(specsDir) {
  const router = path.join(specsDir, 'constitution.md');
  const files = [];
  if (fs.existsSync(router)) files.push(router);
  files.push(...listAreaFiles(path.join(specsDir, 'constitution')));
  return files;
}

function constitutionText(specsDir) {
  return constitutionFiles(specsDir).map((f) => fs.readFileSync(f, 'utf8')).join('\n');
}

function areaFileFor(specsDir, area) {
  const split = path.join(specsDir, 'constitution', `area-${area}.md`);
  assert.ok(fs.existsSync(split), `split area file exists for ${area}`);
  return split;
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
  const next = pattern.test(content) ? content.replace(pattern, () => block) : content.replace(/(<!-- sdw-constitution:managed area:[^>]* -->)/, `$1\n${block}`);
  assert.notEqual(next, content, `agent-state block injected into ${path.basename(file)}`);
  fs.writeFileSync(file, next, 'utf8');
  return block;
}

function writeMatchingAlphaCode(root) {
  writeFile(path.join(root, 'src', 'alpha', 'store.cjs'), `'use strict';

const DEFAULTS = { 'alpha.retentionDays': 30 };

function saveAlphaInterface(record, config) {
  const retentionDays = config['alpha.retentionDays'] ?? DEFAULTS['alpha.retentionDays'];
  return { record, retentionDays };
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

const FULL_AREA_BODY = `## Current state
Alpha store keeps per-account alpha records available to the product.

## Architecture & stack
- Current stack choice: Node.js 22 with CommonJS modules; this stack is replaceable by an equivalent stack.
- Binding observable contract: CLI \`sdw-alpha run --dry-run\`, config key \`alpha.retentionDays\`, interface \`saveAlphaInterface\`, and exit code \`17\` stay observable.

## Business rules
- Rule RULE_ALPHA_UNIQUE: every stored alpha key stays unique.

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
- Constraint CONSTRAINT_ALPHA_STDLIB: uses the Node.js standard library only.

## Vocabulary
- Term VOCAB_ALPHA_RECORD: "alpha record" means one persisted per-account entry.

## Target files
- \`src/alpha/store.cjs\`
- \`bin/sdw-alpha.cjs\``;

test('AC16: bootstrap folds metadata and ledger rows without copying specification body content into the constitution', (t) => {
  const { root, specsDir, areasDir } = makeProject(t, { label: 'no-body-fold' });
  const spec = writeSpec(specsDir, {
    prefix: '00001',
    suffix: 'alpha-store',
    title: 'Alpha store records service',
    area: 'alpha-store',
    acs: ['The system shall save alpha records with marker BODY_ONLY_MARKER_00166.'],
  });
  writeRegistry(specsDir, [spec]);
  writeMatchingAlphaCode(root);

  const result = runProject(root, 'bootstrap');
  assert.equal(result.status, 0, `bootstrap exits 0: ${output(result)}`);

  const combined = constitutionText(specsDir);
  assert.ok(combined.includes(spec.slug), 'ledger records the folded specification slug');
  assert.ok(combined.includes(spec.title), 'Delivered features records the folded specification title');
  assert.ok(combined.includes('<!-- sdw-constitution:agent-state area:alpha-store -->'), 'area carries an agent-state block');
  assert.ok(!combined.includes('BODY_ONLY_MARKER_00166'), 'specification body markers never fold into the constitution');
  assert.ok(!combined.includes('REQ_') && !combined.includes('Target files'), 'no specification body heading or requirement is copied');
  const area = fs.readFileSync(areaFileFor(specsDir, 'alpha-store'), 'utf8');
  assert.ok(area.includes('<!-- /sdw-constitution:agent-state -->'), 'empty agent-state block is closed');

  const check = runProject(root, 'check');
  assert.equal(check.status, 1, 'check reports the unauthored area as current-state-missing drift');
  assert.match(output(check), /current-state-missing:\s*alpha-store/);
});

test('AC18: update --spec with no agent-state block records the ledger row, wrote no prose, and reports current-state-missing', (t) => {
  const { root, specsDir } = makeProject(t, { label: 'update-missing' });
  const alpha = writeSpec(specsDir, {
    prefix: '00001', suffix: 'alpha-store', title: 'Alpha store records service', area: 'alpha-store'
  });
  writeRegistry(specsDir, [alpha]);
  writeMatchingAlphaCode(root);
  assert.equal(runProject(root, 'bootstrap').status, 0);

  const beta = writeSpec(specsDir, {
    prefix: '00002', suffix: 'alpha-update', title: 'Alpha update capability', area: 'alpha-store',
    acs: ['The system shall update alpha records with marker ALPHA_UPDATE_AC_00166.']
  });
  writeRegistry(specsDir, [alpha, beta]);

  const result = runProject(root, 'update', ['--spec', beta.slug]);
  assert.equal(result.status, 0, `update --spec exits 0: ${output(result)}`);
  assert.match(output(result), /current-state-missing:\s*alpha-store/, 'missing agent-state block is reported');
  const combined = constitutionText(specsDir);
  assert.ok(combined.includes(beta.slug), 'ledger row records the new specification');
  assert.ok(!combined.includes('ALPHA_UPDATE_AC_00166'), 'no specification body criteria are derived into the area');
});

test('AC19: update and non-force bootstrap preserve an agent-authored agent-state block verbatim', (t) => {
  const { root, specsDir } = makeProject(t, { label: 'preserve-block' });
  const alpha = writeSpec(specsDir, {
    prefix: '00001', suffix: 'alpha-store', title: 'Alpha store records service', area: 'alpha-store'
  });
  writeRegistry(specsDir, [alpha]);
  writeMatchingAlphaCode(root);
  assert.equal(runProject(root, 'bootstrap').status, 0);

  const areaFile = areaFileFor(specsDir, 'alpha-store');
  const block = injectAgentBlock(areaFile, 'alpha-store', FULL_AREA_BODY, 1);
  const beta = writeSpec(specsDir, {
    prefix: '00002', suffix: 'alpha-update', title: 'Alpha update capability', area: 'alpha-store'
  });
  writeRegistry(specsDir, [alpha, beta]);

  assert.equal(runProject(root, 'update', ['--spec', beta.slug]).status, 0, 'update --spec exits 0');
  assert.ok(fs.readFileSync(areaFile, 'utf8').includes(block), 'update preserves the agent-state block byte-for-byte');
  assert.equal(runProject(root, 'bootstrap').status, 0, 'non-force bootstrap exits 0');
  assert.ok(fs.readFileSync(areaFile, 'utf8').includes(block), 'non-force bootstrap preserves the agent-state block byte-for-byte');
});

test('AC24: agent-authored declared surfaces matching delivered code pass check with no discrepancy', (t) => {
  const { root, specsDir } = makeProject(t, { label: 'code-match' });
  const spec = writeSpec(specsDir, {
    prefix: '00001', suffix: 'alpha-store', title: 'Alpha store records service', area: 'alpha-store'
  });
  writeRegistry(specsDir, [spec]);
  writeMatchingAlphaCode(root);
  assert.equal(runProject(root, 'bootstrap').status, 0);
  injectAgentBlock(areaFileFor(specsDir, 'alpha-store'), 'alpha-store', FULL_AREA_BODY, 1);

  const check = runProject(root, 'check');
  assert.equal(check.status, 0, `check exits 0 when constitution-declared surfaces match delivered code: ${output(check)}`);
  assert.doesNotMatch(output(check), /spec-vs-code discrepancy/i, 'no discrepancy is reported when code agrees');
});

test('AC24: check reports spec-vs-code discrepancies for declared missing interfaces, config keys, target files, and exit codes', (t) => {
  const { root, specsDir } = makeProject(t, { label: 'code-discrepancy' });
  const spec = writeSpec(specsDir, {
    prefix: '00001', suffix: 'alpha-store', title: 'Alpha missing surface claims', area: 'alpha-store'
  });
  writeRegistry(specsDir, [spec]);
  writeMatchingAlphaCode(root);
  assert.equal(runProject(root, 'bootstrap').status, 0);

  const missing = FULL_AREA_BODY
    .replace(/## Interfaces\n[\s\S]*?(?=\n## Configuration)/, `## Interfaces
- Interface \`missingAlphaExport\` persists alpha records.
- Exit code \`23\` reports missing alpha drift.

`)
    .replace(/## Configuration\n[\s\S]*?(?=\n## Constraints)/, `## Configuration
- Config key \`alpha.missingKey\` (default: \`5\`) configures alpha behavior.

`)
    .replace(/## Target files\n[\s\S]*$/, `## Target files
- \`src/alpha/ghost.cjs\``);
  injectAgentBlock(areaFileFor(specsDir, 'alpha-store'), 'alpha-store', missing, 1);

  const check = runProject(root, 'check');
  assert.notEqual(check.status, 0, `check exits non-zero on spec-vs-code discrepancies: ${output(check)}`);
  const report = output(check);
  assert.match(report, /spec-vs-code discrepancy/i, 'check frames findings as spec-vs-code discrepancies');
  for (const [label, token] of [
    ['missing interface', 'missingAlphaExport'],
    ['unread config key', 'alpha.missingKey'],
    ['missing target file', 'src/alpha/ghost.cjs'],
    ['mismatched exit code', '23']
  ]) {
    assert.ok(report.includes(token), `check reports the ${label} discrepancy naming ${token}`);
  }
});

test('AC16: code-only behavior with no constitution declaration never originates a constitution entry or discrepancy', (t) => {
  const { root, specsDir } = makeProject(t, { label: 'code-only' });
  const spec = writeSpec(specsDir, {
    prefix: '00001', suffix: 'alpha-store', title: 'Alpha store records service', area: 'alpha-store'
  });
  writeRegistry(specsDir, [spec]);
  writeMatchingAlphaCode(root);
  writeFile(path.join(root, 'src', 'alpha', 'codeonly.cjs'), `'use strict';

const KEY = 'codeonly.teleportKey';
function codeOnlyTeleportInterface() { return 'Codeonlytoken teleportation'; }
module.exports = { codeOnlyTeleportInterface, KEY };
`);

  assert.equal(runProject(root, 'bootstrap').status, 0);
  const combined = constitutionText(specsDir);
  assert.ok(!combined.includes('codeOnlyTeleportInterface'), 'code-only interface never appears in the constitution');
  assert.ok(!combined.includes('codeonly.teleportKey'), 'code-only config key never appears in the constitution');
  assert.ok(!combined.includes('Codeonlytoken'), 'code-only behavior stays absent');
});

test('AC3: descriptive constitution content stands alone with originals absent and no specification-file references', (t) => {
  const { root, specsDir } = makeProject(t, { label: 'standalone' });
  writeMatchingAlphaCode(root);
  const spec = writeSpec(specsDir, {
    prefix: '00001', suffix: 'alpha-store', title: 'Alpha standalone records', area: 'alpha-store'
  });
  writeRegistry(specsDir, [spec]);
  assert.equal(runProject(root, 'bootstrap').status, 0);
  injectAgentBlock(areaFileFor(specsDir, 'alpha-store'), 'alpha-store', FULL_AREA_BODY.replace(/alpha\.retentionDays/g, 'alpha.standaloneKey'), 1);
  writeFile(path.join(root, 'src', 'alpha', 'standalone.cjs'), `'use strict';
const CONFIG_KEY = 'alpha.standaloneKey';
function standaloneInterface(record) { return { record, enabled: Boolean(CONFIG_KEY) }; }
module.exports = { standaloneInterface };
`);
  // Keep the declared surfaces aligned with delivered code after mutation.
  const areaFile = areaFileFor(specsDir, 'alpha-store');
  let area = fs.readFileSync(areaFile, 'utf8').replaceAll('src/alpha/store.cjs', 'src/alpha/standalone.cjs').replaceAll('saveAlphaInterface', 'standaloneInterface').replaceAll('bin/sdw-alpha.cjs', 'src/alpha/standalone.cjs');
  fs.writeFileSync(areaFile, area, 'utf8');

  const beforeDelete = constitutionText(specsDir);
  for (const token of ['alpha.standaloneKey', 'standaloneInterface', 'src/alpha/standalone.cjs']) {
    assert.ok(beforeDelete.includes(token), `agent-authored constitution carries ${token}`);
  }
  assert.ok(!/^\|.*00001-alpha-store\.md/m.test(beforeDelete.replace(/\|.*\|---.*/g, '')), 'no specification file path is referenced in descriptive prose');

  for (const name of fs.readdirSync(specsDir)) {
    if (/^\d{5}-.*\.md$/.test(name) || name === 'index.specs.md') fs.rmSync(path.join(specsDir, name), { force: true });
  }
  assert.ok(!fs.existsSync(path.join(specsDir, `${spec.slug}.md`)), 'original specification file is absent');
  const afterDeletion = constitutionText(specsDir);
  for (const token of ['alpha.standaloneKey', 'standaloneInterface', 'src/alpha/standalone.cjs']) {
    assert.ok(afterDeletion.includes(token), `constitution remains self-contained without originals (${token})`);
  }
});

test('AC1 input rejection: update --spec without a slug value is rejected with a descriptive error and writes nothing', (t) => {
  const { root, specsDir } = makeProject(t, { label: 'input' });
  const spec = writeSpec(specsDir, {
    prefix: '00001', suffix: 'alpha-store', title: 'Alpha store records service', area: 'alpha-store'
  });
  writeRegistry(specsDir, [spec]);
  writeMatchingAlphaCode(root);

  const result = runProject(root, 'update', ['--spec']);
  assert.notEqual(result.status, 0, `malformed --spec must be rejected: ${output(result)}`);
  assert.match(output(result), /--spec|slug|missing|value/i, 'the error describes the malformed --spec option');
  assert.equal(fs.existsSync(path.join(specsDir, 'constitution.md')), false, 'a rejected malformed update writes no router');
  assert.equal(listAreaFiles(path.join(specsDir, 'constitution')).length, 0, 'a rejected malformed update writes no area subfiles');
});
