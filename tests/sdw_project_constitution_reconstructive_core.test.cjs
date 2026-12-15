'use strict';

// Spec 00134 (Task 1, AC1-AC3): reconstructive constitution generator.
// AC1: bootstrap/update fold requirements, EARS acceptance criteria (positive,
// invariant, failure), config keys, interfaces, and named target files, with
// supersession applied.
// AC2: delivered code evidence confirms/concretes concrete surfaces, check
// reports spec-vs-code discrepancies, and code-only behavior never folds in.
// AC3: descriptive content stands alone, with no copied spec passages and no
// references to original specification files outside history rows.
// Tests drive skills/sdw-project/scripts/sdw_project.cjs as a black box
// against temporary projects; no production code is touched here.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const REPO_ROOT = path.resolve(__dirname, '..');
const PROJECT_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-project', 'scripts', 'sdw_project.cjs');

function makeRoot(t, label) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), `sdw-constitution-134-${label}-`));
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

// Descriptive content excludes history table rows (ledger + Delivered features)
// which may legally retain spec slugs/titles per AC3.
function descriptiveText(specsDir) {
  return constitutionFiles(specsDir)
    .map((file) => fs.readFileSync(file, 'utf8'))
    .join('\n')
    .split(/\r?\n/)
    .filter((line) => !/^\|\s*\d+(?:\s*\|.*)?$/.test(line) && !/^\|\s*\d{5}\s*\|/.test(line))
    .join('\n');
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

function richAlphaBody() {
  return `## Summary

Alpha store keeps per-account alpha records available to the product.

## Description

- Requirement REQ_ALPHA_ATOMIC: The system shall persist alpha records atomically before acknowledging success.
- Requirement REQ_ALPHA_RETENTION: The system shall enforce the configured alpha retention window.

## Acceptance Criteria

- AC1: The system shall save alpha records with marker ALPHA_AC_SAVE_ATOMIC before acknowledging success.
- AC2: Invariant: every stored alpha key stays unique (ALPHA_INVARIANT_UNIQUE).
- AC3: If the alpha payload is malformed, then the system shall reject it with ALPHA_FAILURE_MALFORMED.

## Configuration

- Config key \`alpha.retentionDays\` (default: \`30\`) sets the alpha retention window in days.

## Interfaces

- Interface \`saveAlphaInterface\` persists one alpha record.
- CLI \`sdw-alpha run --dry-run\` checks alpha readiness.
- Exit code \`17\` reports alpha drift.

## Target Files

- \`src/alpha/store.cjs\`
- \`bin/sdw-alpha.cjs\`

## Notes

- Area: alpha-store
`;
}

// ---------- AC1: folding captures structured spec detail ----------

test('AC1: bootstrap captures requirements, acceptance criteria (positive/invariant/failure), config keys, interfaces, and named target files', (t) => {
  const { root, specsDir } = makeProject(t, { label: 'ac1-bootstrap' });
  const spec = writeSpec(specsDir, {
    prefix: '00001',
    suffix: 'alpha-store',
    title: 'Alpha store records service',
    body: richAlphaBody()
  });
  writeRegistry(specsDir, [spec]);
  writeMatchingAlphaCode(root);

  const result = runProject(root, 'bootstrap');
  assert.equal(result.status, 0, `bootstrap must exit 0: ${output(result)}`);
  assert.ok(listAreaFiles(path.join(specsDir, 'constitution')).length >= 1, 'split mode writes the alpha-store area subfile');

  const combined = constitutionText(specsDir);
  for (const expected of [
    ['requirement REQ_ALPHA_ATOMIC', 'REQ_ALPHA_ATOMIC'],
    ['requirement REQ_ALPHA_RETENTION', 'REQ_ALPHA_RETENTION'],
    ['positive acceptance criterion', 'ALPHA_AC_SAVE_ATOMIC'],
    ['invariant acceptance criterion', 'ALPHA_INVARIANT_UNIQUE'],
    ['failure acceptance criterion', 'ALPHA_FAILURE_MALFORMED'],
    ['config key', 'alpha.retentionDays'],
    ['interface', 'saveAlphaInterface'],
    ['CLI interface', '--dry-run'],
    ['exit code', '17'],
    ['named source target file', 'src/alpha/store.cjs'],
    ['named binary target file', 'bin/sdw-alpha.cjs']
  ]) {
    const [label, token] = expected;
    assert.ok(combined.includes(token), `constitution captures the ${label} (${token})`);
  }
  assert.match(combined, /\b30\b/, 'constitution captures the config default value 30');
  assert.ok(combined.includes('alpha-store'), 'the area is recorded under its declared area');
});

test('AC1: update --spec enriches the folded area with the new specification detail', (t) => {
  const { root, specsDir } = makeProject(t, { label: 'ac1-update' });
  const alpha = writeSpec(specsDir, {
    prefix: '00001',
    suffix: 'alpha-store',
    title: 'Alpha store records service',
    body: richAlphaBody()
  });
  writeRegistry(specsDir, [alpha]);
  writeMatchingAlphaCode(root);
  let result = runProject(root, 'bootstrap');
  assert.equal(result.status, 0, `initial bootstrap exits 0: ${output(result)}`);

  writeFile(path.join(root, 'src', 'alpha', 'update.cjs'), `'use strict';

const KEY = 'alpha.updateKey';

function updateAlphaInterface(record, config) {
  return { record, enabled: config[KEY] };
}

module.exports = { updateAlphaInterface };
`);
  writeFile(path.join(root, 'bin', 'sdw-alpha-update.cjs'), `#!/usr/bin/env node
'use strict';

if (process.argv.includes('--strict')) process.exit(29);
`);
  const beta = writeSpec(specsDir, {
    prefix: '00002',
    suffix: 'alpha-update',
    title: 'Alpha update capability',
    specDate: '2026-02-01',
    body: `## Summary

Alpha update capability refreshes existing alpha records in place.

## Description

- Requirement REQ_ALPHA_UPDATE: The system shall refresh alpha records through the update path.

## Acceptance Criteria

- AC1: The system shall update alpha records with marker ALPHA_UPDATE_AC.

## Configuration

- Config key \`alpha.updateKey\` (default: \`11\`) enables alpha updates.

## Interfaces

- Interface \`updateAlphaInterface\` refreshes one alpha record.
- Exit code \`29\` reports alpha update refusal.

## Target Files

- \`src/alpha/update.cjs\`
- \`bin/sdw-alpha-update.cjs\`

## Notes

- Area: alpha-store
`
  });
  writeRegistry(specsDir, [alpha, beta]);

  result = runProject(root, 'update', ['--spec', beta.slug]);
  assert.equal(result.status, 0, `update --spec exits 0: ${output(result)}`);

  const combined = constitutionText(specsDir);
  for (const token of [
    'REQ_ALPHA_UPDATE',
    'ALPHA_UPDATE_AC',
    'alpha.updateKey',
    'updateAlphaInterface',
    'src/alpha/update.cjs',
    'bin/sdw-alpha-update.cjs',
    '29'
  ]) {
    assert.ok(combined.includes(token), `update --spec folds ${token} into the enriched area detail`);
  }
  assert.match(combined, /\b11\b/, 'update folds the new config default value 11');
});

test('AC1: folding applies supersession so only the newest current-state detail survives', (t) => {
  const { root, specsDir } = makeProject(t, { label: 'ac1-supersede' });
  const older = writeSpec(specsDir, {
    prefix: '00010',
    suffix: 'alpha-save-label',
    title: 'Alpha save label',
    specDate: '2026-01-01',
    body: `## Summary

Alpha save button submits records.

## Description

- Requirement: The save button uses the superseded label ALPHA_OLD_LABEL_GRAVAR.

## Acceptance Criteria

- AC1: The system shall display ALPHA_OLD_LABEL_GRAVAR on the alpha save button.

## Target Files

- \`src/alpha/store.cjs\`

## Notes

- Area: alpha-store
`
  });
  const newer = writeSpec(specsDir, {
    prefix: '00011',
    suffix: 'alpha-save-relabel',
    title: 'Alpha save relabel',
    specDate: '2026-02-01',
    body: `## Summary

Alpha save button submits records.

## Description

- Requirement: The save button now uses the current label ALPHA_NEW_LABEL_ARMAZENAR and supersedes the previous wording.

## Acceptance Criteria

- AC1: The system shall display ALPHA_NEW_LABEL_ARMAZENAR on the alpha save button.

## Target Files

- \`src/alpha/store.cjs\`

## Notes

- Area: alpha-store
`
  });
  writeRegistry(specsDir, [older, newer]);
  writeMatchingAlphaCode(root);

  const result = runProject(root, 'bootstrap');
  assert.equal(result.status, 0, `bootstrap exits 0: ${output(result)}`);

  const combined = constitutionText(specsDir);
  assert.ok(combined.includes('ALPHA_NEW_LABEL_ARMAZENAR'), 'current state carries the newest label detail');
  assert.ok(!combined.includes('ALPHA_OLD_LABEL_GRAVAR'), 'superseded detail is rewritten out, never accumulated historically');
});

test('AC1 input rejection: update --spec without a slug value is rejected with a descriptive error and writes nothing', (t) => {
  const { root, specsDir } = makeProject(t, { label: 'ac1-input' });
  const spec = writeSpec(specsDir, {
    prefix: '00001',
    suffix: 'alpha-store',
    title: 'Alpha store records service',
    body: richAlphaBody()
  });
  writeRegistry(specsDir, [spec]);
  writeMatchingAlphaCode(root);

  const result = runProject(root, 'update', ['--spec']);
  assert.notEqual(result.status, 0, `malformed --spec must be rejected: ${output(result)}`);
  assert.match(output(result), /--spec|slug|missing|value/i, 'the error describes the malformed --spec option');
  assert.equal(fs.existsSync(path.join(specsDir, 'constitution.md')), false, 'a rejected malformed update writes no router');
  assert.equal(listAreaFiles(path.join(specsDir, 'constitution')).length, 0, 'a rejected malformed update writes no area subfiles');
});

// ---------- AC2: code evidence cross-check and discrepancy reporting ----------

test('AC2: delivered code evidence confirms concrete surfaces and clean check exits 0', (t) => {
  const { root, specsDir } = makeProject(t, { label: 'ac2-confirm' });
  const spec = writeSpec(specsDir, {
    prefix: '00001',
    suffix: 'alpha-store',
    title: 'Alpha store records service',
    body: richAlphaBody()
  });
  writeRegistry(specsDir, [spec]);
  writeMatchingAlphaCode(root);

  let result = runProject(root, 'bootstrap');
  assert.equal(result.status, 0, `bootstrap exits 0: ${output(result)}`);

  const combined = constitutionText(specsDir);
  for (const token of ['saveAlphaInterface', 'alpha.retentionDays', 'src/alpha/store.cjs', 'bin/sdw-alpha.cjs', '17']) {
    assert.ok(combined.includes(token), `code-confirmed concrete surface ${token} is folded into the constitution`);
  }

  result = runProject(root, 'check');
  assert.equal(result.status, 0, `check exits 0 when declared surfaces match delivered code: ${output(result)}`);
  assert.doesNotMatch(output(result), /discrepan/i, 'no discrepancy is reported when spec and code agree');
});

test('AC2: check reports spec-vs-code discrepancies for missing interfaces, config keys, target files, and exit codes', (t) => {
  const { root, specsDir } = makeProject(t, { label: 'ac2-discrepancy' });
  writeMatchingAlphaCode(root);
  const spec = writeSpec(specsDir, {
    prefix: '00001',
    suffix: 'alpha-missing-surfaces',
    title: 'Alpha missing surface claims',
    body: `## Summary

Alpha claims surfaces that the delivered code does not actually provide.

## Description

- Requirement REQ_ALPHA_MISSING: The system shall expose the claimed alpha surfaces.

## Acceptance Criteria

- AC1: The system shall expose \`missingAlphaExport\` as its interface.

## Configuration

- Config key \`alpha.missingKey\` (default: \`5\`) configures the missing alpha behavior.

## Interfaces

- Interface \`missingAlphaExport\` persists alpha records.
- Exit code \`23\` reports missing alpha drift.

## Target Files

- \`src/alpha/ghost.cjs\`

## Notes

- Area: alpha-store
`
  });
  writeRegistry(specsDir, [spec]);

  let result = runProject(root, 'bootstrap');
  assert.equal(result.status, 0, `bootstrap exits 0 while recording the contradiction for check: ${output(result)}`);

  result = runProject(root, 'check');
  assert.notEqual(result.status, 0, `check exits non-zero on spec-vs-code discrepancies: ${output(result)}`);
  const report = output(result);
  assert.match(report, /spec.*code|code.*spec|discrepan/i, 'check frames the findings as spec-vs-code discrepancies');
  for (const [label, token] of [
    ['missing interface', 'missingAlphaExport'],
    ['unread config key', 'alpha.missingKey'],
    ['missing target file', 'src/alpha/ghost.cjs'],
    ['mismatched exit code', '23']
  ]) {
    assert.ok(report.includes(token), `check reports the ${label} discrepancy naming ${token}`);
  }
});

test('AC2: code-only behavior with no implemented specification is not folded in as a feature', (t) => {
  const { root, specsDir } = makeProject(t, { label: 'ac2-codeonly' });
  const spec = writeSpec(specsDir, {
    prefix: '00001',
    suffix: 'alpha-store',
    title: 'Alpha store records service',
    body: richAlphaBody()
  });
  writeRegistry(specsDir, [spec]);
  writeMatchingAlphaCode(root);
  writeFile(path.join(root, 'src', 'alpha', 'codeonly.cjs'), `'use strict';

const KEY = 'codeonly.teleportKey';

function codeOnlyTeleportInterface() {
  return 'Codeonlytoken teleportation behavior with no specification';
}

module.exports = { codeOnlyTeleportInterface, KEY };
`);

  const result = runProject(root, 'bootstrap');
  assert.equal(result.status, 0, `bootstrap exits 0: ${output(result)}`);

  const combined = constitutionText(specsDir);
  assert.ok(combined.includes('REQ_ALPHA_ATOMIC'), 'the implemented alpha specification still folds');
  assert.ok(!combined.includes('codeOnlyTeleportInterface'), 'code-only interface never originates a feature');
  assert.ok(!combined.includes('codeonly.teleportKey'), 'code-only config key never originates a feature');
  assert.ok(!combined.includes('Codeonlytoken'), 'code-only behavior with no implemented spec stays absent');
});

// ---------- AC3: standalone descriptive content ----------

test('AC3: descriptive content stands alone with originals absent, no copied passages and no spec-file references', (t) => {
  const { root, specsDir } = makeProject(t, { label: 'ac3-standalone' });
  writeFile(path.join(root, 'src', 'alpha', 'standalone.cjs'), `'use strict';

const CONFIG_KEY = 'alpha.standaloneKey';

function standaloneInterface(record) {
  return { record, enabled: Boolean(CONFIG_KEY) };
}

module.exports = { standaloneInterface };
`);
  writeFile(path.join(root, 'bin', 'sdw-standalone.cjs'), `#!/usr/bin/env node
'use strict';

if (process.argv.includes('--drift')) process.exit(19);
`);
  const spec = writeSpec(specsDir, {
    prefix: '00001',
    suffix: 'alpha-standalone',
    title: 'Alpha standalone records',
    body: `## Summary

Alpha standalone store manages alpha records for the product.

## Motivation

VERBATIM_NARRATIVE_BLOCK_SHOULD_NOT_BE_COPIED This background paragraph is narrative planning prose copied from the source specification and must not be pasted verbatim into the constitution.

## Description

- Requirement REQ_STANDALONE_ATOMIC: The system shall persist alpha records atomically.
- Historical context lived in [the original specification](../specs/00001-alpha-standalone.md).

## Acceptance Criteria

- AC1: The system shall save alpha records (STANDALONE_AC_SAVE_TOKEN).
- AC2: Invariant: stored alpha keys stay unique (STANDALONE_INVARIANT_TOKEN).
- AC3: If the alpha input is malformed, then reject it (STANDALONE_FAILURE_TOKEN).

## Configuration

- Config key \`alpha.standaloneKey\` (default: \`7\`) sets the standalone window.

## Interfaces

- Interface \`standaloneInterface\` persists standalone records.
- Exit code \`19\` reports standalone drift.

## Target Files

- \`src/alpha/standalone.cjs\`
- \`bin/sdw-standalone.cjs\`

## Proposal

VERBATIM_PROPOSAL_PASSAGE_SHOULD_NOT_BE_COPIED This proposal paragraph is planning narration, not current-state truth.

## Notes

- Area: alpha-store
`
  });
  writeRegistry(specsDir, [spec]);

  let result = runProject(root, 'bootstrap');
  assert.equal(result.status, 0, `bootstrap exits 0: ${output(result)}`);
  assert.ok(listAreaFiles(path.join(specsDir, 'constitution')).length >= 1, 'split constitution area subfile exists');

  const combined = constitutionText(specsDir);
  for (const token of [
    'REQ_STANDALONE_ATOMIC',
    'STANDALONE_AC_SAVE_TOKEN',
    'STANDALONE_INVARIANT_TOKEN',
    'STANDALONE_FAILURE_TOKEN',
    'alpha.standaloneKey',
    'standaloneInterface',
    'src/alpha/standalone.cjs',
    'bin/sdw-standalone.cjs',
    '19'
  ]) {
    assert.ok(combined.includes(token), `standalone constitution carries ${token}`);
  }
  assert.ok(!combined.includes('VERBATIM_NARRATIVE_BLOCK_SHOULD_NOT_BE_COPIED'), 'no narrative spec passage is copied verbatim');
  assert.ok(!combined.includes('VERBATIM_PROPOSAL_PASSAGE_SHOULD_NOT_BE_COPIED'), 'no proposal spec passage is copied verbatim');

  const descriptive = descriptiveText(specsDir);
  assert.ok(!descriptive.includes('00001-alpha-standalone.md'), 'descriptive content has no reference to the original specification filename');
  assert.ok(!descriptive.includes('../specs/'), 'descriptive content has no link/path into the original specifications directory');

  // Remove the original specification files and registry; the constitution
  // bundle alone must still carry the reconstructive detail and valid links.
  for (const name of fs.readdirSync(specsDir)) {
    if (/^\d{5}-.*\.md$/.test(name) || name === 'index.specs.md') {
      fs.rmSync(path.join(specsDir, name), { force: true });
    }
  }
  assert.ok(!fs.existsSync(path.join(specsDir, `${spec.slug}.md`)), 'original specification file is absent');

  const afterDeletion = constitutionText(specsDir);
  for (const token of ['REQ_STANDALONE_ATOMIC', 'STANDALONE_INVARIANT_TOKEN', 'alpha.standaloneKey', 'src/alpha/standalone.cjs']) {
    assert.ok(afterDeletion.includes(token), `constitution remains self-contained without originals (${token})`);
  }

  const linkRegex = /\]\(([^)]+\.md(?:#[^)]*)?)\)/g;
  let linkCount = 0;
  for (const file of constitutionFiles(specsDir)) {
    const content = fs.readFileSync(file, 'utf8');
    let match;
    while ((match = linkRegex.exec(content)) !== null) {
      linkCount += 1;
      const href = match[1].split('#')[0];
      const resolved = path.resolve(path.dirname(file), href);
      assert.ok(fs.existsSync(resolved), `constitution link ${href} resolves without original spec files`);
      assert.ok(
        !/^\d{5}-.*\.md$/.test(path.basename(resolved)),
        `constitution link ${href} does not point at an original specification file`
      );
    }
  }
  assert.ok(linkCount >= 1, 'split router links to its area subfile');
});

test('review: a prose dotted config key with only a backticked default keys under the dotted key, newest duplicate wins', (t) => {
  const { root, specsDir } = makeProject(t, { label: 'config-prose-key' });
  writeMatchingAlphaCode(root);
  const row = writeSpec(specsDir, {
    prefix: '00041',
    suffix: 'alpha-config-prose',
    title: 'ALPHA alpha-store config prose',
    body: `## Summary

Alpha store retention is configurable.

## Description

- Requirement REQ_ALPHA_CONFIG: The system shall honour the configured retention window.

## Acceptance Criteria

- AC1: The system shall retain alpha records for the configured retention window.

## Configuration

- Config key alpha.retentionDays (default: \`30\`) configures the alpha retention behavior.
- Config key alpha.retentionDays (default: \`45\`) overrides the alpha retention behavior.

## Target Files

- \`src/alpha/store.cjs\`
- \`bin/sdw-alpha.cjs\`
- \`package.json\`

## Notes

- Area: alpha-store
`
  });
  writeRegistry(specsDir, [row]);

  const result = runProject(root, 'bootstrap');
  assert.equal(result.status, 0, `bootstrap must exit 0: ${output(result)}`);

  const text = constitutionText(specsDir);
  const keyed = text.match(/Config key alpha\.retentionDays \(default: `\d+`\)/g) || [];
  assert.equal(keyed.length, 1, `duplicate keys in one folded spec collapse to a single entry, got: ${keyed.join(', ')}`);
  assert.match(text, /alpha\.retentionDays \(default: `45`\)/, 'the newest duplicate bullet wins');
  assert.doesNotMatch(text, /alpha\.retentionDays \(default: `30`\)/, 'the superseded duplicate bullet is not folded');
});

test('review: the same criterion restated as Criterion 1 and AC1 in one spec folds once', (t) => {
  const { root, specsDir } = makeProject(t, { label: 'dup-criterion' });
  writeMatchingAlphaCode(root);
  const row = writeSpec(specsDir, {
    prefix: '00042',
    suffix: 'alpha-dup-criterion',
    title: 'ALPHA alpha-store duplicate criterion',
    body: `## Summary

Alpha store saves records atomically.

## Description

Alpha behavior prose.

## Acceptance criteria

- Criterion 1: The system shall save alpha records atomically before acknowledging success.

## Acceptance Criteria

- AC1: The system shall save alpha records atomically before acknowledging success.

## Target Files

- \`src/alpha/store.cjs\`
- \`bin/sdw-alpha.cjs\`
- \`package.json\`

## Notes

- Area: alpha-store
`
  });
  writeRegistry(specsDir, [row]);

  const result = runProject(root, 'bootstrap');
  assert.equal(result.status, 0, `bootstrap must exit 0: ${output(result)}`);

  const text = constitutionText(specsDir);
  const occurrences = text.split('save alpha records atomically').length - 1;
  assert.equal(occurrences, 1, `the restated criterion folds exactly once, got ${occurrences} occurrences`);
});

test('review: restated Criterion/AC bullets collapse even when a pre-batch bullet also overlaps', (t) => {
  const { root, specsDir } = makeProject(t, { label: 'dup-seeded' });
  writeMatchingAlphaCode(root);
  const seed = writeSpec(specsDir, {
    prefix: '00043',
    suffix: 'alpha-seed-save',
    title: 'ALPHA alpha-store seed save',
    body: `## Summary

Alpha store seed save behavior.

## Description

- Requirement REQ_ALPHA_SEED: The system shall save alpha records.

## Acceptance Criteria

- AC1: The system shall save alpha records atomically before acknowledging success with durability guarantees.

## Target Files

- \`src/alpha/store.cjs\`
- \`bin/sdw-alpha.cjs\`
- \`package.json\`

## Notes

- Area: alpha-store
`
  });
  const restated = writeSpec(specsDir, {
    prefix: '00044',
    suffix: 'alpha-dup-seeded',
    title: 'ALPHA alpha-store duplicate seeded',
    body: `## Summary

Alpha store saves records atomically.

## Description

Alpha behavior prose.

## Acceptance criteria

- Criterion 1: The system shall save alpha records atomically before acknowledging success.

## Acceptance Criteria

- AC1: The system shall save alpha records atomically before acknowledging success.

## Target Files

- \`src/alpha/store.cjs\`
- \`bin/sdw-alpha.cjs\`
- \`package.json\`

## Notes

- Area: alpha-store
`
  });
  writeRegistry(specsDir, [seed, restated]);

  const result = runProject(root, 'bootstrap');
  assert.equal(result.status, 0, `bootstrap must exit 0: ${output(result)}`);

  const areaText = fs.readFileSync(path.join(specsDir, 'constitution', 'area-alpha-store.md'), 'utf8');
  const lines = areaText.split('\n').filter((line) => line.includes('save alpha records atomically'));
  assert.equal(lines.length, 1, `the restated criterion folds exactly once in a non-empty area, got: ${lines.join(' | ')}`);
});

test('review: same-batch restatement wins over an older pre-batch bullet when both overlap the long form', (t) => {
  const { root, specsDir } = makeProject(t, { label: 'dup-samebatch' });
  writeMatchingAlphaCode(root);
  const seed = writeSpec(specsDir, {
    prefix: '00045',
    suffix: 'alpha-merge-seed',
    title: 'ALPHA alpha-store merge seed',
    body: `## Summary

Alpha store seed save behavior.

## Description

- Requirement REQ_ALPHA_SEED: The system shall save alpha records.

## Acceptance Criteria

- AC1: The system shall save alpha records atomically before acknowledging success durability guarantees.

## Notes

- Area: alpha-store
`
  });
  const restated = writeSpec(specsDir, {
    prefix: '00046',
    suffix: 'alpha-merge-dup',
    title: 'ALPHA alpha-store merge duplicate',
    body: `## Summary

Alpha store saves records atomically and quickly.

## Description

Alpha behavior prose.

## Acceptance criteria

- Criterion 1: The system shall save alpha records quickly safely reliably.

## Acceptance Criteria

- AC1: The system shall save alpha records atomically before acknowledging success durability guarantees quickly safely.

## Notes

- Area: alpha-store
`
  });
  writeRegistry(specsDir, [seed, restated]);

  const result = runProject(root, 'bootstrap');
  assert.equal(result.status, 0, `bootstrap must exit 0: ${output(result)}`);

  const areaText = fs.readFileSync(path.join(specsDir, 'constitution', 'area-alpha-store.md'), 'utf8');
  assert.ok(!areaText.includes('reliably'), 'the short same-batch restatement folds into its long twin instead of surviving beside it');
  const occurrences = areaText.split('guarantees quickly safely').length - 1;
  assert.equal(occurrences, 1, `the long restatement folds exactly once, got ${occurrences} occurrences`);
});

test('review: a restatement of a twin that replaced a pre-batch slot folds into that slot, not into an earlier bullet', (t) => {
  const { root, specsDir } = makeProject(t, { label: 'dup-slot' });
  writeMatchingAlphaCode(root);
  const seedX = writeSpec(specsDir, {
    prefix: '00047',
    suffix: 'alpha-slot-seed-x',
    title: 'ALPHA alpha-store slot seed x',
    body: `## Summary

Alpha store slot seed x behavior.

## Description

- Requirement REQ_ALPHA_SLOT_X: The system shall save alpha records quickly.

## Acceptance Criteria

- AC1: The system shall save alpha records quickly safely reliably.

## Notes

- Area: alpha-store
`
  });
  const seedR = writeSpec(specsDir, {
    prefix: '00048',
    suffix: 'alpha-slot-seed-r',
    title: 'ALPHA alpha-store slot seed r',
    body: `## Summary

Alpha store slot seed r behavior.

## Description

- Requirement REQ_ALPHA_SLOT_R: The system shall load alpha records.

## Acceptance Criteria

- AC1: The system shall load alpha records atomically before acknowledging success.

## Notes

- Area: alpha-store
`
  });
  const restated = writeSpec(specsDir, {
    prefix: '00049',
    suffix: 'alpha-slot-dup',
    title: 'ALPHA alpha-store slot duplicate',
    body: `## Summary

Alpha store slot duplicate behavior.

## Description

Alpha behavior prose.

## Acceptance criteria

- Criterion 1: The system shall load alpha records atomically before acknowledging success durability.

## Acceptance Criteria

- AC1: The system shall save alpha records quickly safely reliably load atomically before acknowledging success durability.

## Notes

- Area: alpha-store
`
  });
  writeRegistry(specsDir, [seedX, seedR, restated]);

  const result = runProject(root, 'bootstrap');
  assert.equal(result.status, 0, `bootstrap must exit 0: ${output(result)}`);

  const areaText = fs.readFileSync(path.join(specsDir, 'constitution', 'area-alpha-store.md'), 'utf8');
  const durabilityLines = areaText.split('\n').filter((line) => line.includes('durability'));
  assert.equal(durabilityLines.length, 1, `the same-batch twin in a snapshot slot folds exactly once, got: ${durabilityLines.join(' | ')}`);
  const reliablyLines = areaText.split('\n').filter((line) => line.includes('reliably'));
  assert.equal(reliablyLines.length, 2, `the unrelated earlier bullet survives beside the folded restatement, got: ${reliablyLines.join(' | ')}`);
});

test('review: a same-batch twin wins over an exact pre-batch restatement match', (t) => {
  const { root, specsDir } = makeProject(t, { label: 'dup-exact-batch' });
  writeMatchingAlphaCode(root);
  const seedP1 = writeSpec(specsDir, {
    prefix: '00050',
    suffix: 'alpha-exact-seed-p1',
    title: 'ALPHA alpha-store exact seed p1',
    body: `## Summary

Alpha store exact seed p1 save behavior.

## Description

- Requirement REQ_ALPHA_EXACT_P1: The system shall save alpha records.

## Acceptance Criteria

- AC1: The system shall save alpha records quickly safely reliably durability.

## Notes

- Area: alpha-store
`
  });
  const seedP2 = writeSpec(specsDir, {
    prefix: '00051',
    suffix: 'alpha-exact-seed-p2',
    title: 'ALPHA alpha-store exact seed p2',
    body: `## Summary

Alpha store exact seed p2 load behavior.

## Description

- Requirement REQ_ALPHA_EXACT_P2: The system shall load alpha records.

## Acceptance Criteria

- AC1: The system shall load alpha records quickly safely atomically before.

## Notes

- Area: alpha-store
`
  });
  const restated = writeSpec(specsDir, {
    prefix: '00052',
    suffix: 'alpha-exact-dup',
    title: 'ALPHA alpha-store exact duplicate',
    body: `## Summary

Alpha store exact duplicate behavior.

## Description

Alpha behavior prose.

## Acceptance criteria

- Criterion 1: The system shall save alpha records quickly safely reliably durability load atomically before.

## Acceptance Criteria

- AC1: The system shall load alpha records quickly safely atomically before.

## Notes

- Area: alpha-store
`
  });
  writeRegistry(specsDir, [seedP1, seedP2, restated]);

  const result = runProject(root, 'bootstrap');
  assert.equal(result.status, 0, `bootstrap must exit 0: ${output(result)}`);

  const areaText = fs.readFileSync(path.join(specsDir, 'constitution', 'area-alpha-store.md'), 'utf8');
  const reliablyLines = areaText.split('\n').filter((line) => line.includes('reliably'));
  assert.equal(reliablyLines.length, 0, `the exact pre-batch match must not shadow the same-batch twin, got: ${reliablyLines.join(' | ')}`);
  const loadLines = areaText.split('\n').filter((line) => line.includes('load alpha records quickly'));
  assert.equal(loadLines.length, 2, `the folded restatement and the surviving pre-batch bullet remain, got: ${loadLines.join(' | ')}`);
});
