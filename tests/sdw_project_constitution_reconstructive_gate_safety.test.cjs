'use strict';

// Spec 00134 (Task 3, AC6-AC7): completeness gate strictness and write safety.
// AC6: `sdw-project check` reports missing/placeholder reconstructive sections
// as warnings that do not fail a default check, while `check --strict` fails
// the command on those warnings.
// AC7: all constitution writes stay atomic (temp-file-plus-rename, no partial
// rewrites), Node.js standard-library-only, and inside the project root,
// including under `constitution.enabled` gating; `check` is read-only.
// Tests drive the public CLIs as black boxes against temporary projects, with
// one in-process rename-failure probe for write atomicity. No production code
// is modified here.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { builtinModules } = require('node:module');

const sdwProject = require('../skills/sdw-project/scripts/sdw_project.cjs');
const sdwShipPr = require('../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');
const PROJECT_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-project', 'scripts', 'sdw_project.cjs');
const PAST = new Date('2020-01-01T00:00:00.000Z');

function makeRoot(t, label) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), `sdw-constitution-134-gate-${label}-`));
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

function writeSpec(specsDir, { prefix, suffix, title, body, status = 'implemented', specDate = '2026-01-01' }) {
  const slug = `${prefix}-${suffix}`;
  const frontmatterStatus = status === 'implemented' ? 'implemented' : 'draft';
  const content = `---
id: "${prefix}"
slug: ${slug}
title: ${JSON.stringify(title)}
source: local
status: ${frontmatterStatus}
specDate: ${specDate}
---

# Specification — ${title}

${body.trim()}
`;
  fs.writeFileSync(path.join(specsDir, `${slug}.md`), content, 'utf8');
  return {
    prefix,
    slug,
    title,
    status: status === 'implemented' ? 'completed' : 'pending',
    specDate
  };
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
  for (const file of walkFiles(root)) {
    map.set(path.relative(root, file), fs.readFileSync(file, 'utf8'));
  }
  return map;
}

function warningLines(proc) {
  return output(proc).split(/\r?\n/).filter((line) => /^warning:\s/.test(line.trim()));
}

function driftLines(proc) {
  return output(proc).split(/\r?\n/).filter((line) => /^drift:\s/.test(line.trim()));
}

function parseJsonOutput(proc) {
  const text = String(proc.stdout || '').trim();
  return JSON.parse(text);
}

function replaceLevel2Section(content, heading, body) {
  const lines = String(content).split(/\r?\n/);
  const start = lines.findIndex((line) => line.trim() === `## ${heading}`);
  assert.ok(start >= 0, `section "## ${heading}" exists in fixture`);
  let end = start + 1;
  while (end < lines.length
    && !/^##\s+/.test(lines[end])
    && !/^<!--\s*\/sdw-constitution:managed/.test(lines[end].trim())) {
    end += 1;
  }
  return [...lines.slice(0, start + 1), '', body, '', ...lines.slice(end)].join('\n');
}

function stampPast(files) {
  for (const file of files) fs.utimesSync(file, PAST, PAST);
}

// ---------- rich fixture: every reconstructive section is populated ----------

const RICH_AREA = 'alpha-store';

function richSpecBody() {
  return `## Summary

Alpha store keeps per-account alpha records available to the product.

## Description

- Requirement REQ_ALPHA_ATOMIC: The system shall persist alpha records atomically before acknowledging success.

## Acceptance Criteria

- AC1: The system shall save alpha records with marker ALPHA_AC_SAVE before acknowledging success.
- AC2: Invariant: every stored alpha key stays unique (ALPHA_INVARIANT_UNIQUE).
- AC3: If the alpha payload is malformed, then the system shall reject it with ALPHA_FAILURE_MALFORMED.

## Architecture & Stack

- Current stack choice: Node.js 22 with CommonJS \`.cjs\` modules; this stack is replaceable by an equivalent stack.
- Binding observable contract: CLI \`sdw-alpha run --dry-run\`, config key \`alpha.retentionDays\`, interface \`saveAlphaInterface\`, and exit code \`17\` must stay observable.

## Business Rules

- Rule RULE_ALPHA_UNIQUE: every stored alpha key stays unique and duplicates are rejected before persistence.

## Features / Behavior

- Feature FEATURE_ALPHA_SAVE: saving an alpha record validates then persists it atomically.

## Data & State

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

## Target Files

- \`src/alpha/store.cjs\`
- \`bin/sdw-alpha.cjs\`

## Notes

- Area: ${RICH_AREA}
`;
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

function initRichProject(root, { splitLines = 10, constitution = null } = {}) {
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
    body: richSpecBody()
  });
  writeRegistry(specsDir, [spec]);
  return { root, specsDir, areasDir: path.join(specsDir, 'constitution'), spec };
}

function makeRichProject(t, options = {}) {
  const root = makeRoot(t, options.label || 'rich');
  return initRichProject(root, options);
}

// Legacy pre-00134 constitution: Summary-lead prose only, no reconstructive
// sections anywhere and no project-level architecture content.
function makeLegacyProject(t, { label = 'legacy' } = {}) {
  const { root, specsDir, areasDir } = makePlainProject(t, { label });
  const spec = writeSpec(specsDir, {
    prefix: '00001',
    suffix: RICH_AREA,
    title: 'Legacy alpha store service',
    body: `## Summary

Legacy alpha store keeps alpha records available.

## Description

Legacy alpha behavior with no structured reconstructive detail.

## Acceptance Criteria

- AC1: The system shall keep alpha records available.

## Notes

- Area: ${RICH_AREA}
`
  });
  writeRegistry(specsDir, [spec]);

  writeFile(path.join(specsDir, 'constitution.md'), `# Product Constitution — legacy
<!-- sdw-constitution:managed -->
- Updated: 2026-01-01 · Specs folded: 1 · Areas: 1

## Project summary

Legacy summary prose.

## Areas

| Area | Summary | Specs | Details |
|---|---|---|---|
| ${RICH_AREA} | Legacy alpha summary. | 1 | [area-${RICH_AREA}.md](constitution/area-${RICH_AREA}.md) |

## Implemented specs

| Order | Prefix | Slug | Title | Area |
|---|---|---|---|---|
| 1 | ${spec.prefix} | ${spec.slug} | ${spec.title} | ${RICH_AREA} |
<!-- /sdw-constitution:managed -->
`);
  writeFile(path.join(areasDir, `area-${RICH_AREA}.md`), `# Area — ${RICH_AREA}
<!-- sdw-constitution:managed area:${RICH_AREA} -->
## Current state

Legacy current-state prose.

## Delivered features

| Prefix | Feature |
|---|---|
| ${spec.prefix} | ${spec.title} |
<!-- /sdw-constitution:managed -->
`);
  return { root, specsDir, areasDir, spec };
}

// ---------- AC6: default warnings vs --strict failures ----------

test('AC6: a clean reconstructed constitution passes default check and --strict check with exit 0 and no warnings', (t) => {
  const { root } = makeRichProject(t, { label: 'ac6-clean' });
  const bootstrap = runProject(root, 'bootstrap');
  assert.equal(bootstrap.status, 0, `bootstrap exits 0: ${output(bootstrap)}`);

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
  const { root } = makeLegacyProject(t, { label: 'ac6-missing' });

  const check = runProject(root, 'check');
  assert.equal(check.status, 0, `default check reports missing sections as warnings without failing: ${output(check)}`);
  const warnings = warningLines(check);
  assert.ok(warnings.length > 0, `default check emits warnings for missing reconstructive sections: ${output(check)}`);
  assert.match(warnings.join('\n'), new RegExp(RICH_AREA), 'warning names the affected area');
  assert.match(warnings.join('\n'), /project[- ]level architecture/i, 'warning names the missing project-level architecture content');
  assert.match(warnings.join('\n'), /missing/i, 'warnings identify the sections as missing');
  // Only applicable sections warn (AC4): the legacy spec folds no detail
  // buckets, so only the always-synthesized architecture sections are
  // required; inapplicable concepts (e.g. business rules) stay silent.
  assert.doesNotMatch(warnings.join('\n'), /business\s+rules?/i, 'inapplicable concepts do not warn');
  assert.equal(warnings.length, 2, 'only the area and project-level architecture warnings fire');
  assert.deepEqual(driftLines(check), [], 'legacy fixture has no drift; the warnings alone never fail default check');

  const strict = runProject(root, 'check', ['--strict']);
  assert.equal(strict.status, 1, `strict check fails on missing reconstructive sections: ${output(strict)}`);
  const strictWarnings = warningLines(strict);
  assert.deepEqual(strictWarnings, warnings, 'strict check still reports the same missing-section warnings');
  assert.match(output(strict), /missing/i, 'strict failure output names the missing sections');
  assert.deepEqual(driftLines(strict), [], 'strict failure is raised by the warnings, not drift');
  assert.doesNotMatch(output(strict), /constitution check passed/i, 'strict check does not report success');

  const jsonDefault = runProject(root, 'check', ['--json']);
  assert.equal(jsonDefault.status, 0, 'default check --json exits 0 with warnings');
  const defaultReport = parseJsonOutput(jsonDefault);
  assert.equal(defaultReport.code, 0, 'default --json code is 0 despite warnings');
  assert.equal(defaultReport.warnings.length, 2, 'default --json lists the missing area and project architecture warnings');
  assert.deepEqual(defaultReport.drift, [], 'default --json drift stays empty');

  const jsonStrict = runProject(root, 'check', ['--strict', '--json']);
  assert.equal(jsonStrict.status, 1, 'strict check --json exits 1 with warnings');
  const strictReport = parseJsonOutput(jsonStrict);
  assert.equal(strictReport.code, 1, 'strict --json code is 1');
  assert.deepEqual(strictReport.warnings, defaultReport.warnings, 'strict --json preserves the same warnings');
  assert.deepEqual(strictReport.drift, [], 'strict --json drift stays empty');
});

test('AC6: check --strict fails on placeholder-only reconstructive sections while default check warns without failing', (t) => {
  const { root, specsDir, areasDir } = makeRichProject(t, { label: 'ac6-placeholder' });
  const bootstrap = runProject(root, 'bootstrap');
  assert.equal(bootstrap.status, 0, `bootstrap exits 0: ${output(bootstrap)}`);

  const areaFile = path.join(areasDir, `area-${RICH_AREA}.md`);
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
  assert.match(warnings.join('\n'), new RegExp(RICH_AREA), 'placeholder warning names the affected area');
  assert.deepEqual(driftLines(check), [], 'placeholder fixture has no drift');

  const strict = runProject(root, 'check', ['--strict']);
  assert.equal(strict.status, 1, `strict check fails on placeholder-only sections: ${output(strict)}`);
  assert.deepEqual(warningLines(strict), warnings, 'strict check still reports the placeholder warnings');
  assert.match(output(strict), /placeholder/i, 'strict failure output names placeholder-only sections');

  const jsonStrict = runProject(root, 'check', ['--strict', '--json']);
  assert.equal(jsonStrict.status, 1, 'strict check --json exits 1 on placeholders');
  const report = parseJsonOutput(jsonStrict);
  assert.equal(report.code, 1, 'strict --json code is 1');
  assert.ok(report.warnings.some((line) => /placeholder/i.test(line)), 'strict --json warnings include placeholder findings');
});

test('AC6: check --strict still fails on drift and stays a disabled no-op exit 0', (t) => {
  const { root, specsDir } = makeRichProject(t, { label: 'ac6-drift' });
  const bootstrap = runProject(root, 'bootstrap');
  assert.equal(bootstrap.status, 0, `bootstrap exits 0: ${output(bootstrap)}`);

  const beta = writeSpec(specsDir, {
    prefix: '00002',
    suffix: 'beta-worker',
    title: 'Beta worker service',
    body: `## Summary

Beta worker drains queued beta jobs.

## Notes

- Area: beta-worker
`
  });
  writeRegistry(specsDir, [
    { prefix: '00001', slug: `00001-${RICH_AREA}`, title: `Alpha store ${RICH_AREA} service`, status: 'completed', specDate: '2026-01-01' },
    beta
  ]);

  const strictDrift = runProject(root, 'check', ['--strict']);
  assert.equal(strictDrift.status, 1, `strict check exits 1 on drift: ${output(strictDrift)}`);
  assert.ok(driftLines(strictDrift).some((line) => line.includes(beta.slug)), 'strict drift output names the unfolded specification');
  assert.match(output(strictDrift), /missing from (the )?ledger/i, 'strict drift output describes ledger drift');

  const disabled = makePlainProject(t, { constitution: { enabled: false }, label: 'ac6-disabled' });
  const disabledSpec = writeSpec(disabled.specsDir, {
    prefix: '00001',
    suffix: RICH_AREA,
    title: 'Disabled alpha store service',
    body: `## Summary\n\nDisabled alpha store.\n\n## Notes\n\n- Area: ${RICH_AREA}\n`
  });
  writeRegistry(disabled.specsDir, [disabledSpec]);
  for (const args of [[], ['--strict']]) {
    const result = runProject(disabled.root, 'check', args);
    assert.equal(result.status, 0, `disabled check ${args.join(' ')} exits 0: ${output(result)}`);
    assert.match(output(result), /skipped: disabled/, 'disabled check reports skipped: disabled');
  }
  assert.equal(fs.existsSync(path.join(disabled.specsDir, 'constitution.md')), false, 'disabled strict check writes no router');
});

test('AC6 input rejection: check --strict rejects invalid constitution config and malformed --root with descriptive errors, writing nothing', (t) => {
  const { root, specsDir } = makePlainProject(t, {
    constitution: { enabled: 'yes' },
    label: 'ac6-input'
  });
  const spec = writeSpec(specsDir, {
    prefix: '00001',
    suffix: RICH_AREA,
    title: 'Input rejection alpha store service',
    body: `## Summary\n\nInput rejection alpha store.\n\n## Notes\n\n- Area: ${RICH_AREA}\n`
  });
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

test('AC7: constitution writes are atomic temp-file-plus-rename, Node.js standard-library-only, and leave no temp files or partial documents', (t) => {
  const source = fs.readFileSync(PROJECT_SCRIPT, 'utf8');
  const builtins = new Set(builtinModules.flatMap((m) => [m, m.replace(/^node:/, '')]));
  const requires = [...source.matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1]);
  assert.ok(requires.length > 0, 'sdw_project.cjs explicitly loads its modules');
  for (const specifier of requires) {
    assert.ok(builtins.has(specifier), `require("${specifier}") is a Node.js standard library module`);
  }
  assert.match(source, /renameSync/, 'writes land by renaming a completed temp file over the target');
  assert.match(source, /\.tmp-/, 'the completed temp file is written under a temp suffix before rename');

  for (const [label, splitLines] of [['split', 10], ['inline', 100000]]) {
    const { root, specsDir, areasDir } = makeRichProject(t, { splitLines, label: `ac7-atomic-${label}` });
    const bootstrap = runProject(root, 'bootstrap');
    assert.equal(bootstrap.status, 0, `${label}: bootstrap exits 0: ${output(bootstrap)}`);

    const managed = [path.join(specsDir, 'constitution.md'), ...listAreaFiles(areasDir)];
    if (label === 'split') assert.ok(listAreaFiles(areasDir).length >= 1, 'split bootstrap writes area subfiles');
    else assert.equal(listAreaFiles(areasDir).length, 0, 'inline bootstrap writes no area subfiles');

    for (const file of managed) {
      const content = fs.readFileSync(file, 'utf8');
      assert.ok(content.includes('<!-- /sdw-constitution:managed -->'), `${label}: ${path.basename(file)} is a complete managed document`);
    }
    const leftovers = walkFiles(root).filter((file) => path.basename(file).includes('.tmp-'));
    assert.deepEqual(leftovers, [], `${label}: no temp files remain after constitution writes`);
  }
});

test('AC7: a failed rename during update leaves every existing constitution file byte-identical (no partial rewrite)', (t) => {
  const { root, specsDir, areasDir } = makeRichProject(t, { label: 'ac7-failed-rename' });
  const bootstrap = runProject(root, 'bootstrap');
  assert.equal(bootstrap.status, 0, `bootstrap exits 0: ${output(bootstrap)}`);

  const beta = writeSpec(specsDir, {
    prefix: '00002',
    suffix: 'beta-worker',
    title: 'Beta worker service',
    body: `## Summary

Beta worker drains queued beta jobs.

## Notes

- Area: beta-worker
`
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
  assert.equal(
    fs.existsSync(path.join(areasDir, 'area-beta-worker.md')),
    false,
    'a failed rename never leaves a partially written target area file'
  );
});

test('AC7: enabled constitution writes stay inside the project root (split, inline, and custom in-root paths)', (t) => {
  for (const [label, constitution] of [
    ['split', { enabled: true, splitLines: 10 }],
    ['inline', { enabled: true, splitLines: 100000 }],
    ['custom-inside', {
      enabled: true,
      splitLines: 10,
      file: '{projectRoot}/docs/constitution.md',
      areasDir: '{projectRoot}/docs/areas'
    }]
  ]) {
    const parent = makeRoot(t, `ac7-inside-parent-${label}`);
    const root = path.join(parent, 'project');
    fs.mkdirSync(root, { recursive: true });
    const sentinel = path.join(parent, 'outside-sentinel.txt');
    writeFile(sentinel, 'SENTINEL_SHOULD_NOT_CHANGE\n');
    const parentEntriesBefore = fs.readdirSync(parent).sort();

    const { specsDir } = initRichProject(root, { constitution });
    const bootstrap = runProject(root, 'bootstrap');
    assert.equal(bootstrap.status, 0, `${label}: bootstrap exits 0: ${output(bootstrap)}`);

    const beta = writeSpec(specsDir, {
      prefix: '00002',
      suffix: 'beta-worker',
      title: 'Beta worker service',
      body: `## Summary\n\nBeta worker drains beta jobs.\n\n## Notes\n\n- Area: beta-worker\n`
    });
    writeRegistry(specsDir, [
      { prefix: '00001', slug: `00001-${RICH_AREA}`, title: `Alpha store ${RICH_AREA} service`, status: 'completed', specDate: '2026-01-01' },
      beta
    ]);
    const update = runProject(root, 'update', ['--spec', beta.slug]);
    assert.equal(update.status, 0, `${label}: update exits 0: ${output(update)}`);

    assert.deepEqual(fs.readdirSync(parent).sort(), parentEntriesBefore, `${label}: no files or directories are created outside the project root`);
    assert.equal(fs.readFileSync(sentinel, 'utf8'), 'SENTINEL_SHOULD_NOT_CHANGE\n', `${label}: the outside sibling file is untouched`);

    const rootReal = fs.realpathSync(root);
    for (const file of walkFiles(root)) {
      const real = fs.realpathSync(file);
      const rel = path.relative(rootReal, real);
      assert.ok(rel && !rel.startsWith('..') && !path.isAbsolute(rel), `${label}: written file ${file} resolves inside the project root`);
    }

    const routerFile = constitution.file
      ? path.resolve(root, constitution.file.replace('{projectRoot}', root).replace('{specsDir}', specsDir))
      : path.join(specsDir, 'constitution.md');
    const router = fs.readFileSync(routerFile, 'utf8');
    const linkRegex = /\]\(([^)]+\.md)(?:#[^)]*)?\)/g;
    let match;
    while ((match = linkRegex.exec(router)) !== null) {
      const resolved = path.resolve(path.dirname(routerFile), match[1]);
      const rel = path.relative(rootReal, fs.realpathSync(resolved));
      assert.ok(rel && !rel.startsWith('..') && !path.isAbsolute(rel), `${label}: router link ${match[1]} resolves inside the project root`);
    }
    if (label === 'custom-inside') {
      assert.ok(fs.existsSync(path.join(root, 'docs', 'constitution.md')), 'custom in-root router path is honored');
      assert.ok(listAreaFiles(path.join(root, 'docs', 'areas')).length >= 1, 'custom in-root areasDir receives area subfiles');
    }
  }
});

function assertEscapedConstitutionConfigRejected(t, label, constitution) {
  const parent = makeRoot(t, `ac7-escape-parent-${label}`);
  const root = path.join(parent, 'project');
  fs.mkdirSync(root, { recursive: true });
  const { specsDir } = initRichProject(root);
  const outside = path.join(parent, 'outside');
  fs.mkdirSync(outside, { recursive: true });
  if (label.includes('symlink')) {
    fs.symlinkSync(outside, path.join(root, 'escape-link'), 'dir');
  }
  const configPath = path.join(root, '.sdw', 'config.json');
  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  config.constitution = constitution;
  writeJson(configPath, config);

  for (const [subcommand, args] of [['bootstrap', []], ['update', []]]) {
    const result = runProject(root, subcommand, args);
    assert.equal(result.status, 1, `${label}: ${subcommand} exits 1 on escaped constitution paths: ${output(result)}`);
    assert.match(
      output(result),
      /outside the project root/i,
      `${label}: ${subcommand} rejects the config as outside the project root`
    );
    assert.match(
      output(result),
      label.startsWith('areas-') ? /constitution\.areasDir/ : /constitution\.file/,
      `${label}: the rejection names the escaped constitution key`
    );
  }

  assert.deepEqual(fs.readdirSync(outside), [], `${label}: nothing is written outside the project root`);
  assert.equal(
    fs.existsSync(path.join(parent, 'escaped-router.md')) || fs.existsSync(path.join(parent, 'escaped-areas')),
    false,
    `${label}: no ../escaped path is created next to the project root`
  );
  assert.equal(fs.existsSync(path.join(specsDir, 'constitution.md')), false, `${label}: no router is partially written inside the root either`);
}

test('AC7 input rejection: constitution file/areasDir parent-traversal escapes are rejected before any write', (t) => {
  assertEscapedConstitutionConfigRejected(t, 'file-parent-escape', {
    enabled: true,
    splitLines: 10,
    file: '{projectRoot}/../escaped-router.md'
  });
  assertEscapedConstitutionConfigRejected(t, 'areas-parent-escape', {
    enabled: true,
    splitLines: 10,
    file: '{specsDir}/constitution.md',
    areasDir: '{projectRoot}/../escaped-areas'
  });
});

test('AC7 input rejection: constitution file/areasDir symlink escapes are rejected before any write', (t) => {
  assertEscapedConstitutionConfigRejected(t, 'areas-symlink-escape', {
    enabled: true,
    splitLines: 10,
    file: '{specsDir}/constitution.md',
    areasDir: '{projectRoot}/escape-link/areas'
  });
  assertEscapedConstitutionConfigRejected(t, 'file-symlink-escape', {
    enabled: true,
    splitLines: 10,
    file: '{projectRoot}/escape-link/constitution.md'
  });
});

test('AC7: while constitution.enabled is false, bootstrap/update/check --strict exit 0 and write nothing anywhere', (t) => {
  const { root, specsDir } = makePlainProject(t, { constitution: { enabled: false }, label: 'ac7-disabled' });
  const spec = writeSpec(specsDir, {
    prefix: '00001',
    suffix: RICH_AREA,
    title: 'Disabled alpha store service',
    body: `## Summary\n\nDisabled alpha store.\n\n## Notes\n\n- Area: ${RICH_AREA}\n`
  });
  writeRegistry(specsDir, [spec]);
  const before = snapshotTree(root);

  for (const [subcommand, args] of [
    ['bootstrap', []],
    ['update', []],
    ['update', ['--spec', spec.slug]],
    ['check', []],
    ['check', ['--strict']]
  ]) {
    const result = runProject(root, subcommand, args);
    assert.equal(result.status, 0, `disabled ${subcommand} ${args.join(' ')} exits 0: ${output(result)}`);
    assert.match(output(result), /skipped: disabled/, 'disabled subcommand reports skipped: disabled');
  }

  const after = snapshotTree(root);
  assert.deepEqual([...after.keys()].sort(), [...before.keys()].sort(), 'no files are created or removed while disabled');
  for (const [file, content] of before) {
    assert.equal(after.get(file), content, `${file} is byte-identical while disabled`);
  }
  assert.equal(fs.existsSync(path.join(specsDir, 'constitution.md')), false, 'disabled gating writes no router');
  assert.equal(listAreaFiles(path.join(specsDir, 'constitution')).length, 0, 'disabled gating writes no area subfiles');
});

test('AC7: check and check --strict are read-only, even when they fail on missing sections', (t) => {
  const { root, specsDir, areasDir } = makeLegacyProject(t, { label: 'ac7-readonly' });
  const files = [
    path.join(root, '.sdw', 'config.json'),
    ...walkFiles(specsDir)
  ];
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
  assert.deepEqual(
    walkFiles(root).filter((file) => path.basename(file).includes('.tmp-')),
    [],
    'check leaves no temp files behind'
  );
  assert.equal(
    listAreaFiles(areasDir).length,
    1,
    'check does not create or remove area subfiles'
  );
});

// ---------- Consumer integration (sdw-ship-pr delivery hook) ----------

test('AC6/AC7 consumer integration: the enabled sdw-ship-pr constitution hook delivers a strict-clean bundle confined to the project root', async (t) => {
  const parent = makeRoot(t, 'ac7-ship-parent');
  const root = path.join(parent, 'project');
  fs.mkdirSync(root, { recursive: true });
  const { specsDir, spec } = initRichProject(root);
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
    assert.ok(!rel.startsWith('..') && !path.isAbsolute(rel), `hook-written file ${file} stays inside the project root`);
  }
  assert.ok(fs.existsSync(path.join(specsDir, 'constitution.md')), 'the hook writes the router inside the project root');
  assert.deepEqual(
    walkFiles(root).filter((file) => path.basename(file).includes('.tmp-')),
    [],
    'the hook leaves no temp files behind'
  );
});
