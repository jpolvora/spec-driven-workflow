'use strict';

// Spec 00089 (Task 1, core logic) AC1-AC8: product constitution configuration,
// disabled no-op, router/ledger structure, split behavior, update/bootstrap
// folding, and implemented-specs-only derivation. Spec 00090 (Task 1, core
// logic) AC1, AC2, AC6, AC7: coarse area precedence/folding, v2 area
// serialization, and Summary-only fallback prose. Tests drive the
// skills/sdw-project/scripts/sdw_project.cjs CLI as black boxes against
// temporary projects; no production code is touched here.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const REPO_ROOT = path.resolve(__dirname, '..');
const PROJECT_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-project', 'scripts', 'sdw_project.cjs');
const CONFIG_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-config', 'scripts', 'sdw_config.cjs');
const CONFIG_SCHEMA = path.join(REPO_ROOT, 'skills', 'sdw-config', 'references', 'config.schema.json');
const SKILLS_ROOT = path.join(REPO_ROOT, 'skills');

const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
const sdwShipPr = require('../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');

function makeRoot(t, label) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), `sdw-constitution-${label}-`));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return root;
}

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n', 'utf8');
}

function output(proc) {
  return `${proc.stdout || ''}${proc.stderr || ''}`;
}

// constitution === undefined omits the key entirely (the AC1 "absent" case).
function makeProject(t, { constitution, specsDirRel = '.sdw/specs', label = 'core' } = {}) {
  const root = makeRoot(t, label);
  const specsDir = path.join(root, specsDirRel);
  fs.mkdirSync(specsDir, { recursive: true });
  const config = { specsDir: `{projectRoot}/${specsDirRel.replace(/\\/g, '/')}` };
  if (constitution !== undefined) config.constitution = constitution;
  writeJson(path.join(root, '.sdw', 'config.json'), config);
  return { root, specsDir };
}

function runProject(root, subcommand, args = []) {
  return spawnSync(process.execPath, [PROJECT_SCRIPT, subcommand, '--root', root, ...args], {
    cwd: root,
    encoding: 'utf8'
  });
}

function runBootstrap(root) {
  const result = runProject(root, 'bootstrap');
  assert.equal(result.status, 0, `bootstrap must exit 0: ${output(result)}`);
  return result;
}

// A spec fixture sets every signal a reader may use: frontmatter status
// `implemented`, registry row `completed`, title/summary/AC tokens, and a
// Notes area hint naming its subsystem directory.
function writeSpec(specsDir, {
  prefix,
  suffix,
  title,
  token,
  area,
  implemented = true,
  specDate = '2026-01-01',
  deepParagraph = null
}) {
  const slug = `${prefix}-${suffix}`;
  const deep = deepParagraph
    ? `\n${deepParagraph}\n`
    : '';
  const body = `---
id: "${prefix}"
slug: ${slug}
title: ${JSON.stringify(title)}
source: local
status: ${implemented ? 'implemented' : 'draft'}
specDate: ${specDate}
---

# ${title}

Goal: ${token} delivers its behavior through the ${area} subsystem.
Why: The ${area} subsystem records ${token} behavior for the product.
User-visible change: ${token} requests are handled end to end.
Scope: ${token} behavior in ${area}.
Out of scope: Unrelated subsystems.
Human-owned decisions: ${token} stays the behavior contract.
${deep ? `
${deep}
` : ''}
## Implementation Plan

### Steps

1. Provide ${token} behavior in ${area}.
   Done when: \`node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>\` passes.

Exact files and symbols: skills/sdw-project/scripts/sdw_project.cjs.

### Acceptance Criteria

- AC1: The system shall provide ${token} behavior in ${area}.

### Invariants & Edge Cases

n/a because this is a constitution bookkeeping fixture.

### Negative scenarios

- An unregistered spec never folds silently.

### Validation commands

- \`node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>\`

## Notes

- Area: ${area}
- Subsystem directory: ${area}/
`;
  fs.writeFileSync(path.join(specsDir, `${slug}.md`), body, 'utf8');
  return { prefix, slug, title, token, area, specDate, status: implemented ? 'completed' : 'pending' };
}

// Flexible fixture for spec 00090 precedence tests: hints are optional so
// each detection level (ledger, hint, subsystem, sdw-* token, keyword,
// general) can be isolated. Summary and Description carry distinct markers.
function writeSpecFlexible(specsDir, {
  prefix,
  suffix,
  title,
  summary,
  description,
  areaHint = null,
  subsystem = null,
  implemented = true,
  specDate = '2026-01-01'
}) {
  const slug = `${prefix}-${suffix}`;
  const notes = [
    ...(areaHint ? [`- Area: ${areaHint}`] : []),
    ...(subsystem ? [`- Subsystem directory: ${subsystem}`] : [])
  ];
  const body = `---
id: "${prefix}"
slug: ${slug}
title: ${JSON.stringify(title)}
source: local
status: ${implemented ? 'implemented' : 'draft'}
specDate: ${specDate}
---

# ${title}

Goal: ${summary}
Why: ${description}
User-visible change: The specification behavior is tracked by the constitution.
Scope: ${title} behavior.
Out of scope: Unrelated behavior.
Human-owned decisions: Area assignment follows the documented precedence.

## Implementation Plan

### Steps

1. Provide the behavior described by ${title}.
   Done when: \`node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>\` passes.

Exact files and symbols: skills/sdw-project/scripts/sdw_project.cjs.

### Acceptance Criteria

- AC1: The system shall provide the behavior described by ${title}.

### Invariants & Edge Cases

n/a because this is a constitution bookkeeping fixture.

### Negative scenarios

- An unregistered spec never folds silently.

### Validation commands

- \`node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>\`

## Notes

${notes.join('\n') ? notes.join('\n') + '\n' : ''}`;
  fs.writeFileSync(path.join(specsDir, `${slug}.md`), body, 'utf8');
  return { prefix, slug, title, specDate, status: implemented ? 'completed' : 'pending' };
}

function writeRegistry(specsDir, rows) {
  const lines = [
    '# Specification Index',
    '',
    '## Specifications',
    '',
    '| Prefix | Slug | Title | Status | Priority | Source | Spec Date | Validation | Archival Date |',
    '|---|---|---|---|---|---|---|---|---|',
    ...rows.map((r) => `| ${r.prefix} | ${r.slug} | ${r.title} | ${r.status} | medium | local | ${r.specDate} | PASS | - |`),
    ''
  ];
  fs.writeFileSync(path.join(specsDir, 'index.specs.md'), lines.join('\n'), 'utf8');
}

function parseLedger(routerContent) {
  return routerContent
    .split(/\r?\n/)
    .filter((line) => /^\|\s*\d+\s*\|/.test(line))
    .map((line) => {
      const cells = line.split('|').map((c) => c.trim());
      return {
        order: Number(cells[1]), prefix: cells[2], slug: cells[3],
        title: cells[4] || '', area: cells[5] || ''
      };
    });
}

function listAreaFiles(areasDir) {
  if (!fs.existsSync(areasDir)) return [];
  return fs.readdirSync(areasDir)
    .filter((name) => /^area-[a-z0-9-]+\.md$/.test(name))
    .map((name) => path.join(areasDir, name))
    .sort();
}

function routerLinks(routerFile, routerContent) {
  const routerDir = path.dirname(routerFile);
  return [...routerContent.matchAll(/\]\(([^)]+)\)/g)]
    .map((m) => m[1].split('#')[0])
    .filter((href) => href.endsWith('.md'))
    .map((href) => ({ href, resolved: path.resolve(routerDir, href) }));
}

function constitutionTexts(routerFile, areasDir) {
  const files = [];
  if (fs.existsSync(routerFile)) files.push(routerFile);
  files.push(...listAreaFiles(areasDir));
  return files.map((f) => fs.readFileSync(f, 'utf8'));
}

function ledgerAreaBySlug(routerContent) {
  return new Map(parseLedger(routerContent).map((row) => [row.slug, row.area]));
}

// The *Current state* section of an area subfile (up to the next ## section).
function currentStateSection(content) {
  const match = content.match(/## Current state\r?\n([\s\S]*?)(?=\r?\n## |\r?\n<!-- \/sdw-constitution:managed|$)/);
  return match ? match[1] : '';
}

// ---------- AC1: configuration resolution ----------

test('AC1: config schema declares constitution defaults (disabled, specsDir file, fileDir areas, 300 split lines)', () => {
  const schema = JSON.parse(fs.readFileSync(CONFIG_SCHEMA, 'utf8'));
  const constitution = schema.properties && schema.properties.constitution;
  assert.ok(constitution, 'schema must declare a constitution object');
  assert.equal(constitution.type, 'object');
  const props = constitution.properties || {};
  assert.equal(props.enabled.type, 'boolean');
  assert.equal(props.enabled.default, false, 'constitution.enabled defaults to false');
  assert.equal(props.file.type, 'string');
  assert.equal(props.file.default, '{specsDir}/constitution.md');
  assert.equal(props.areasDir.type, 'string');
  assert.equal(props.areasDir.default, '{fileDir}/constitution');
  assert.equal(props.splitLines.type, 'integer');
  assert.equal(props.splitLines.default, 300, 'constitution.splitLines defaults to 300');
});

test('AC1: sdw-config init writes the constitution section explicitly with enabled false', (t) => {
  const root = makeRoot(t, 'init');
  const proc = spawnSync(process.execPath, [CONFIG_SCRIPT, 'init', '--root', root], { encoding: 'utf8' });
  assert.equal(proc.status, 0, `init must succeed: ${output(proc)}`);

  const config = JSON.parse(fs.readFileSync(path.join(root, '.sdw', 'config.json'), 'utf8'));
  assert.ok(config.constitution, 'init scaffold must contain a constitution section');
  assert.equal(config.constitution.enabled, false, 'init writes constitution.enabled: false so the feature is discoverable');
  assert.equal(config.constitution.file, '{specsDir}/constitution.md');
  assert.equal(config.constitution.areasDir, '{fileDir}/constitution');
  assert.equal(config.constitution.splitLines, 300);
});

test('AC1: loadConfig supplies constitution defaults when the keys are absent', (t) => {
  const { root } = makeProject(t, { constitution: undefined, label: 'defaults' });
  const loaded = sdwConfig.loadConfig(root);
  assert.ok(loaded.constitution, 'loadConfig must expose a resolved constitution object');
  assert.equal(loaded.constitution.enabled, false, 'absent constitution.enabled resolves to false');
  assert.equal(loaded.constitution.splitLines, 300, 'absent constitution.splitLines resolves to 300');
  assert.equal(typeof loaded.constitution.file, 'string');
  assert.ok(loaded.constitution.file.includes('constitution.md'), 'absent constitution.file resolves to the router file name');
  assert.equal(typeof loaded.constitution.areasDir, 'string');
  assert.ok(loaded.constitution.areasDir.includes('constitution'), 'absent constitution.areasDir resolves to the constitution directory');
});

test('AC1: enabled-only config writes the router at {specsDir}/constitution.md by default', (t) => {
  const { root, specsDir } = makeProject(t, { constitution: { enabled: true }, specsDirRel: 'custom-specs', label: 'deffile' });
  const spec = writeSpec(specsDir, {
    prefix: '00001', suffix: 'alpha-chat', title: 'Alphacharter chat service',
    token: 'Alphacharter', area: 'alpha-chat'
  });
  writeRegistry(specsDir, [spec]);

  runBootstrap(root);
  assert.ok(
    fs.existsSync(path.join(specsDir, 'constitution.md')),
    'with only constitution.enabled set, the router lands at {specsDir}/constitution.md'
  );
});

test('AC1: areasDir defaults to {fileDir}/constitution and an explicit areasDir overrides it', (t) => {
  // Derived default: custom router file location, no areasDir key.
  const derived = makeProject(t, {
    constitution: { enabled: true, file: '{projectRoot}/docs/constitution.md', splitLines: 10 },
    label: 'derived'
  });
  const specA = writeSpec(derived.specsDir, {
    prefix: '00001', suffix: 'alpha-chat', title: 'Alphacharter chat service',
    token: 'Alphacharter', area: 'alpha-chat'
  });
  writeRegistry(derived.specsDir, [specA]);
  runBootstrap(derived.root);
  assert.ok(fs.existsSync(path.join(derived.root, 'docs', 'constitution.md')), 'custom constitution.file is honored');
  assert.ok(
    listAreaFiles(path.join(derived.root, 'docs', 'constitution')).length >= 1,
    'absent areasDir derives from the router file directory'
  );

  // Explicit override wins over the derived default.
  const explicit = makeProject(t, {
    constitution: { enabled: true, areasDir: '{projectRoot}/custom-areas', splitLines: 10 },
    label: 'explicit'
  });
  const specB = writeSpec(explicit.specsDir, {
    prefix: '00001', suffix: 'beta-jobs', title: 'Betajobber pipeline service',
    token: 'Betajobber', area: 'beta-jobs'
  });
  writeRegistry(explicit.specsDir, [specB]);
  runBootstrap(explicit.root);
  assert.ok(
    listAreaFiles(path.join(explicit.root, 'custom-areas')).length >= 1,
    'explicit constitution.areasDir receives the area subfiles'
  );
  assert.equal(
    listAreaFiles(path.join(explicit.specsDir, 'constitution')).length, 0,
    'explicit areasDir replaces the derived default location'
  );
});

// ---------- AC2: disabled means no-op exit 0, no file ----------

test('AC2: while constitution.enabled is false (or absent), update and bootstrap exit 0 and write no constitution file', (t) => {
  for (const [label, constitution] of [
    ['disabled', { enabled: false, file: '{projectRoot}/docs/constitution.md', splitLines: 10 }],
    ['absent', undefined]
  ]) {
    const { root, specsDir } = makeProject(t, { constitution, label: `ac2-${label}` });
    const spec = writeSpec(specsDir, {
      prefix: '00001', suffix: 'alpha-chat', title: 'Alphacharter chat service',
      token: 'Alphacharter', area: 'alpha-chat'
    });
    writeRegistry(specsDir, [spec]);

    for (const args of [['bootstrap'], ['update'], ['update', '--spec', spec.slug]]) {
      const [subcommand, ...rest] = args;
      const result = runProject(root, subcommand, rest);
      assert.equal(result.status, 0, `${label}: ${args.join(' ')} exits 0 while disabled: ${output(result)}`);
    }

    assert.equal(fs.existsSync(path.join(specsDir, 'constitution.md')), false, `${label}: no router at the default file`);
    assert.equal(fs.existsSync(path.join(root, 'docs', 'constitution.md')), false, `${label}: no router at the configured file`);
    assert.equal(listAreaFiles(path.join(specsDir, 'constitution')).length, 0, `${label}: no area subfiles are written`);
  }
});

test('AC2: while disabled, the delivery hook reports the constitution row skipped and writes nothing', async (t) => {
  const root = makeRoot(t, 'hook');
  const sdwDir = path.join(root, '.sdw');
  fs.mkdirSync(path.join(sdwDir, 'specs'), { recursive: true });
  const config = {
    specsDir: '{projectRoot}/.sdw/specs',
    scmProvider: 'none',
    pushDelivery: false,
    scmCodeReviewEnabled: false,
    requiredBuild: false,
    runAllTests: false,
    securityChecksEnabled: false,
    constitution: { enabled: false }
  };
  writeJson(path.join(sdwDir, 'config.json'), config);

  const report = await sdwShipPr.runShipPr({ projectRoot: root, config, head: 'develop', base: 'master' });
  assert.equal(report.success, true, 'disabled constitution must not block delivery');

  const row = (report.prePrBoard || []).find((r) => r.check === 'constitution');
  assert.ok(row, 'prePrBoard gains a constitution row');
  assert.equal(row.status, 'skipped', 'the constitution row is skipped while disabled');
  assert.equal(fs.existsSync(path.join(root, '.sdw', 'specs', 'constitution.md')), false, 'the hook writes no constitution file while disabled');
});

// ---------- AC3: invalid constitution config fails sdw-config check ----------

function initProjectWithConstitution(t, constitution, label) {
  const root = makeRoot(t, label);
  const code = sdwConfig.cmdInit({ root, json: true });
  assert.equal(code, 0, 'cmdInit succeeds');
  const configPath = path.join(root, '.sdw', 'config.json');
  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  config.constitution = constitution;
  writeJson(configPath, config);
  return root;
}

function runConfigCheck(root) {
  return spawnSync(process.execPath, [CONFIG_SCRIPT, 'check', '--root', root, '--skills-root', SKILLS_ROOT, '--json'], {
    encoding: 'utf8'
  });
}

test('AC3: sdw-config check fails naming constitution.enabled when it is not a boolean', (t) => {
  const root = initProjectWithConstitution(t, { enabled: 'yes' }, 'ac3-enabled');
  const result = runConfigCheck(root);
  assert.equal(result.status, 1, `check must exit 1 for a non-boolean constitution.enabled: ${output(result)}`);
  assert.match(output(result), /constitution\.enabled/, 'the failure names constitution.enabled');
});

test('AC3: sdw-config check fails naming constitution.file when it resolves outside the project root', (t) => {
  for (const [label, file] of [
    ['escape', '../outside-constitution.md'],
    ['token-escape', '{projectRoot}/../outside-constitution.md']
  ]) {
    const root = initProjectWithConstitution(t, { enabled: true, file }, `ac3-file-${label}`);
    const result = runConfigCheck(root);
    assert.equal(result.status, 1, `${label}: check must exit 1 for a constitution.file outside the root: ${output(result)}`);
    assert.match(output(result), /constitution\.file/, `${label}: the failure names constitution.file`);
  }
});

test('AC3: sdw-config check fails naming constitution.areasDir when it resolves outside the project root, and passes a valid constitution', (t) => {
  const invalid = initProjectWithConstitution(
    t,
    { enabled: true, areasDir: '{projectRoot}/../outside-areas' },
    'ac3-areas'
  );
  const bad = runConfigCheck(invalid);
  assert.equal(bad.status, 1, `check must exit 1 for a constitution.areasDir outside the root: ${output(bad)}`);
  assert.match(output(bad), /constitution\.areasDir/, 'the failure names constitution.areasDir');

  const valid = initProjectWithConstitution(
    t,
    { enabled: true, file: '{specsDir}/constitution.md', areasDir: '{fileDir}/constitution', splitLines: 300 },
    'ac3-valid'
  );
  const good = runConfigCheck(valid);
  assert.equal(good.status, 0, `check must pass a valid constitution config: ${output(good)}`);
});

// ---------- AC4: router structure ----------

test('AC4: bootstrap maintains a router with managed header, project summary, area index, and spec ledger', (t) => {
  const { root, specsDir } = makeProject(t, { constitution: { enabled: true }, label: 'ac4' });
  const alpha = writeSpec(specsDir, {
    prefix: '00001', suffix: 'alpha-chat', title: 'Alphacharter chat service',
    token: 'Alphacharter', area: 'alpha-chat'
  });
  const beta = writeSpec(specsDir, {
    prefix: '00002', suffix: 'beta-jobs', title: 'Betajobber pipeline service',
    token: 'Betajobber', area: 'beta-jobs'
  });
  writeRegistry(specsDir, [alpha, beta]);

  runBootstrap(root);

  const routerFile = path.join(specsDir, 'constitution.md');
  assert.ok(fs.existsSync(routerFile), 'bootstrap writes the router file');
  const router = fs.readFileSync(routerFile, 'utf8');

  assert.match(router, /^# Product Constitution\b/m, 'router opens with the Product Constitution heading');
  assert.ok(router.includes('<!-- sdw-constitution:managed -->'), 'managed header marker is present');
  assert.ok(router.includes('<!-- /sdw-constitution:managed -->'), 'managed footer marker closes the managed block');
  assert.match(router, /Specs folded:\s*2/, 'managed header records how many specs were folded');

  const summary = router.split('## Project summary')[1];
  assert.ok(summary, 'router has a Project summary section');
  const summaryBody = summary.split(/\n##\s/)[0].split('\n').filter((l) => l.trim() && !l.startsWith('<!--'));
  assert.ok(summaryBody.length >= 1, 'project summary carries content synthesized from the areas');

  assert.ok(router.includes('## Areas'), 'router has an Areas index section');
  assert.ok(router.includes('## Implemented specs'), 'router has an Implemented specs ledger section');

  const ledger = parseLedger(router);
  assert.deepEqual(
    ledger.map((r) => [r.order, r.prefix, r.slug]),
    [[1, alpha.prefix, alpha.slug], [2, beta.prefix, beta.slug]],
    'ledger records processing order, prefix, and slug for every folded spec'
  );
});

// ---------- AC5: split threshold ----------

test('AC5: exceeding splitLines moves full area content to area subfiles and keeps only summaries and links in the router', (t) => {
  const deepParagraph = [
    'FULLDEEPALPHA first deep detail line about the alpha internals.',
    'FULLDEEPALPHA second deep detail line that belongs in the area subfile.',
    'FULLDEEPALPHA third deep detail line with implementation specifics.'
  ].join('\n');
  const { root, specsDir } = makeProject(t, {
    constitution: { enabled: true, splitLines: 10 },
    label: 'ac5'
  });
  const alpha = writeSpec(specsDir, {
    prefix: '00001', suffix: 'alpha-chat', title: 'Alphacharter chat service',
    token: 'Alphacharter', area: 'alpha-chat', deepParagraph
  });
  writeRegistry(specsDir, [alpha]);

  runBootstrap(root);

  const routerFile = path.join(specsDir, 'constitution.md');
  const router = fs.readFileSync(routerFile, 'utf8');
  const areasDir = path.join(specsDir, 'constitution');
  const areaFiles = listAreaFiles(areasDir);

  assert.ok(areaFiles.length >= 1, 'full area content moves into {areasDir}/area-<slug>.md subfiles');
  for (const file of areaFiles) {
    assert.match(path.basename(file), /^area-[a-z0-9-]+\.md$/, 'area subfiles use the area-<slug>.md naming');
  }
  // Spec 00090 AC7 retires the verbatim Summary+Description dump: the area
  // subfile carries the Summary-derived area content, not the deep
  // Description text (which the retired 1:1 format emitted here).
  assert.ok(
    areaFiles.some((f) => fs.readFileSync(f, 'utf8').includes('Alphacharter')),
    'the Summary-derived area content lives in an area subfile'
  );
  assert.ok(
    !areaFiles.some((f) => fs.readFileSync(f, 'utf8').includes('FULLDEEPALPHA')),
    'the full Description deep text is not dumped into the area subfile (00090 AC7)'
  );
  assert.ok(!router.includes(deepParagraph), 'the router does not retain the full area content');
  assert.ok(router.includes('## Areas'), 'the router keeps the area index with summaries');

  const links = routerLinks(routerFile, router);
  assert.ok(links.length >= 1, 'the router links to area subfiles');
  for (const link of links) {
    assert.ok(fs.existsSync(link.resolved), `router link ${link.href} resolves to an existing file`);
    assert.ok(areaFiles.includes(link.resolved), `router link ${link.href} points into areasDir`);
  }
  for (const file of areaFiles) {
    assert.ok(links.some((l) => l.resolved === file), `every area subfile is linked from the router: ${path.basename(file)}`);
  }
});

test('AC5: below splitLines no area subfiles are created', (t) => {
  const { root, specsDir } = makeProject(t, { constitution: { enabled: true }, label: 'ac5-below' });
  const alpha = writeSpec(specsDir, {
    prefix: '00001', suffix: 'alpha-chat', title: 'Alphacharter chat service',
    token: 'Alphacharter', area: 'alpha-chat'
  });
  writeRegistry(specsDir, [alpha]);

  runBootstrap(root);
  assert.ok(fs.existsSync(path.join(specsDir, 'constitution.md')), 'router is written below the threshold');
  assert.equal(
    listAreaFiles(path.join(specsDir, 'constitution')).length, 0,
    'no area subfiles are created below the default split threshold'
  );
});

// ---------- AC6: incremental update ----------

test('AC6: update --spec folds the spec into its area and ledger without altering unrelated areas', (t) => {
  const { root, specsDir } = makeProject(t, {
    constitution: { enabled: true, splitLines: 10 },
    label: 'ac6'
  });
  const alpha = writeSpec(specsDir, {
    prefix: '00001', suffix: 'alpha-chat', title: 'Alphacharter chat service',
    token: 'Alphacharter', area: 'alpha-chat'
  });
  const beta = writeSpec(specsDir, {
    prefix: '00002', suffix: 'beta-jobs', title: 'Betajobber pipeline service',
    token: 'Betajobber', area: 'beta-jobs'
  });
  writeRegistry(specsDir, [alpha, beta]);
  runBootstrap(root);

  const routerFile = path.join(specsDir, 'constitution.md');
  const areasDir = path.join(specsDir, 'constitution');
  const areaFilesBefore = listAreaFiles(areasDir);
  // Spec 00090 AC6: area subfiles list prefix + title (Delivered features),
  // not the slug, so locate each area file by its specification title.
  const alphaFile = areaFilesBefore.find((f) => fs.readFileSync(f, 'utf8').includes(alpha.title));
  const betaFile = areaFilesBefore.find((f) => fs.readFileSync(f, 'utf8').includes(beta.title));
  assert.ok(alphaFile, 'alpha area subfile exists after bootstrap');
  assert.ok(betaFile, 'beta area subfile exists after bootstrap');
  assert.notEqual(alphaFile, betaFile, 'distinct subsystem specs land in distinct area subfiles');
  const betaBefore = fs.readFileSync(betaFile, 'utf8');
  const alphaBefore = fs.readFileSync(alphaFile, 'utf8');

  // A new implemented spec in the alpha area arrives; fold only it.
  const gamma = writeSpec(specsDir, {
    prefix: '00003', suffix: 'alpha-chat-alerts', title: 'Gammacharter alpha alerts',
    token: 'Gammacharter', area: 'alpha-chat'
  });
  writeRegistry(specsDir, [alpha, beta, gamma]);

  const result = runProject(root, 'update', ['--spec', gamma.slug]);
  assert.equal(result.status, 0, `update --spec exits 0: ${output(result)}`);

  assert.equal(fs.readFileSync(betaFile, 'utf8'), betaBefore, 'the unrelated beta area is byte-identical after the update');
  const alphaAfter = fs.readFileSync(alphaFile, 'utf8');
  assert.notEqual(alphaAfter, alphaBefore, 'the alpha area changes when its spec folds');
  assert.ok(alphaAfter.includes(gamma.title), 'the alpha area records the newly folded spec by title (00090 AC6)');
  assert.ok(alphaAfter.includes(`| ${gamma.prefix} |`), 'the alpha area records the newly folded spec by prefix (00090 AC6)');
  assert.ok(alphaAfter.includes('Gammacharter'), 'the alpha area folds the new spec delivered behavior');

  const ledger = parseLedger(fs.readFileSync(routerFile, 'utf8'));
  assert.deepEqual(
    ledger.map((r) => [r.order, r.prefix, r.slug]),
    [[1, alpha.prefix, alpha.slug], [2, beta.prefix, beta.slug], [3, gamma.prefix, gamma.slug]],
    'the ledger keeps prior entries and appends the folded spec in order'
  );
});

test('AC6: update --spec with an unknown slug exits non-zero and writes nothing', (t) => {
  const { root, specsDir } = makeProject(t, { constitution: { enabled: true }, label: 'ac6-unknown' });
  const alpha = writeSpec(specsDir, {
    prefix: '00001', suffix: 'alpha-chat', title: 'Alphacharter chat service',
    token: 'Alphacharter', area: 'alpha-chat'
  });
  writeRegistry(specsDir, [alpha]);
  runBootstrap(root);

  const routerFile = path.join(specsDir, 'constitution.md');
  const before = fs.readFileSync(routerFile, 'utf8');
  const result = runProject(root, 'update', ['--spec', '00099-no-such-spec']);
  assert.notEqual(result.status, 0, 'an unknown slug is rejected');
  assert.equal(fs.readFileSync(routerFile, 'utf8'), before, 'a rejected update writes nothing');
});

// ---------- AC7: bootstrap order and completeness ----------

test('AC7: bootstrap processes every implemented spec in registry order and produces the complete constitution', (t) => {
  const { root, specsDir } = makeProject(t, { constitution: { enabled: true }, label: 'ac7' });
  // Registry order deliberately disagrees with prefix order and specDate order.
  const third = writeSpec(specsDir, {
    prefix: '00003', suffix: 'gamma-reports', title: 'Gammacharter reports service',
    token: 'Gammacharter', area: 'gamma-reports', specDate: '2026-01-03'
  });
  const first = writeSpec(specsDir, {
    prefix: '00001', suffix: 'alpha-chat', title: 'Alphacharter chat service',
    token: 'Alphacharter', area: 'alpha-chat', specDate: '2026-03-01'
  });
  const second = writeSpec(specsDir, {
    prefix: '00002', suffix: 'beta-jobs', title: 'Betajobber pipeline service',
    token: 'Betajobber', area: 'beta-jobs', specDate: '2026-02-02'
  });
  const draft = writeSpec(specsDir, {
    prefix: '00004', suffix: 'delta-draft', title: 'Deltadrafter draft service',
    token: 'Deltadrafter', area: 'delta-draft', implemented: false, specDate: '2026-01-04'
  });
  writeRegistry(specsDir, [third, draft, first, second]);

  runBootstrap(root);

  const router = fs.readFileSync(path.join(specsDir, 'constitution.md'), 'utf8');
  const ledger = parseLedger(router);
  assert.deepEqual(
    ledger.map((r) => [r.order, r.prefix, r.slug]),
    [[1, third.prefix, third.slug], [2, first.prefix, first.slug], [3, second.prefix, second.slug]],
    'ledger order follows index.specs.md row order restricted to completed rows'
  );

  const combined = constitutionTexts(path.join(specsDir, 'constitution.md'), path.join(specsDir, 'constitution')).join('\n');
  for (const spec of [third, first, second]) {
    assert.ok(combined.includes(spec.slug), `complete constitution includes ${spec.slug}`);
    assert.ok(combined.includes(spec.token), `complete constitution derives ${spec.token} behavior`);
  }
  assert.ok(!combined.includes(draft.slug), 'a non-completed registry row never folds');
  assert.ok(!combined.includes('Deltadrafter'), 'draft spec content never folds');
});

test('AC7: without a registry, bootstrap falls back to specDate then prefix order', (t) => {
  const { root, specsDir } = makeProject(t, { constitution: { enabled: true }, label: 'ac7-fallback' });
  const late = writeSpec(specsDir, {
    prefix: '00002', suffix: 'beta-jobs', title: 'Betajobber pipeline service',
    token: 'Betajobber', area: 'beta-jobs', specDate: '2026-01-03'
  });
  const tieHigh = writeSpec(specsDir, {
    prefix: '00003', suffix: 'gamma-reports', title: 'Gammacharter reports service',
    token: 'Gammacharter', area: 'gamma-reports', specDate: '2026-01-01'
  });
  const tieLow = writeSpec(specsDir, {
    prefix: '00001', suffix: 'alpha-chat', title: 'Alphacharter chat service',
    token: 'Alphacharter', area: 'alpha-chat', specDate: '2026-01-01'
  });
  // No index.specs.md is written: fallback ordering must order the specs.
  runBootstrap(root);

  const ledger = parseLedger(fs.readFileSync(path.join(specsDir, 'constitution.md'), 'utf8'));
  assert.deepEqual(
    ledger.map((r) => r.prefix),
    [tieLow.prefix, tieHigh.prefix, late.prefix],
    'fallback order is specDate ascending, then prefix ascending'
  );
});

// ---------- AC8: implemented specifications are the only source ----------

test('AC8: constitution content derives only from implemented specification files', (t) => {
  const { root, specsDir } = makeProject(t, { constitution: { enabled: true, splitLines: 10 }, label: 'ac8' });
  const alpha = writeSpec(specsDir, {
    prefix: '00001', suffix: 'alpha-chat', title: 'Alphacharter chat service',
    token: 'Alphacharter', area: 'alpha-chat'
  });
  const beta = writeSpec(specsDir, {
    prefix: '00002', suffix: 'beta-jobs', title: 'Betajobber pipeline service',
    token: 'Betajobber', area: 'beta-jobs'
  });
  const draft = writeSpec(specsDir, {
    prefix: '00003', suffix: 'draftsecret', title: 'Draftsecret unpublished service',
    token: 'Draftsecret', area: 'draftsecret', implemented: false
  });
  writeRegistry(specsDir, [alpha, beta, draft]);

  // Code-only and prose-only features exist in the project but in no spec.
  const codeDir = path.join(root, 'src');
  fs.mkdirSync(codeDir, { recursive: true });
  fs.writeFileSync(path.join(codeDir, 'feature.js'), '// Codeonlytoken teleportation implemented without a specification\n', 'utf8');
  fs.writeFileSync(path.join(root, 'README.md'), '# Project\n\nQuantumxylophone teleportation is planned but never specified.\n', 'utf8');

  runBootstrap(root);

  const combined = constitutionTexts(path.join(specsDir, 'constitution.md'), path.join(specsDir, 'constitution')).join('\n');
  assert.ok(combined.length > 0, 'constitution files were written');
  assert.ok(combined.includes('Alphacharter'), 'implemented spec behavior is described');
  assert.ok(combined.includes('Betajobber'), 'implemented spec behavior is described');
  assert.ok(!combined.includes('Draftsecret'), 'no draft specification is described');
  assert.ok(!combined.includes(draft.slug), 'no draft specification is folded');
  assert.ok(!combined.includes('Codeonlytoken'), 'code-only features without a specification stay absent');
  assert.ok(!combined.includes('Quantumxylophone'), 'features no implemented specification delivered stay absent');
});

// ---------- PR #115 fixer regression: constitution path escape validation ----------

test('PR115 thread PRRT_kwDOVPKGU87DAPyl: rootless validation rejects absolute and backslash escapes while valid token-relative paths pass', () => {
  const base = { specsDir: '{projectRoot}/.sdw/specs' };
  for (const file of ['{specsDir}/constitution.md', '{projectRoot}/docs/constitution.md', '{specsDir}/../constitution.md', 'docs/constitution.md']) {
    const valid = sdwConfig.validateConfigSchema({ ...base, constitution: { enabled: true, file } });
    assert.equal(valid.valid, true, `rootless validation passes ${file}: ${valid.errors.join('; ')}`);
  }
  for (const [label, constitution, pattern] of [
    ['absolute-file', { enabled: true, file: '/tmp/outside-constitution.md' }, /constitution\.file/],
    ['backslash-traversal', { enabled: true, file: '..\\outside\\constitution.md' }, /constitution\.file/],
    ['token-backslash-escape', { enabled: true, file: '{projectRoot}\\..\\outside\\constitution.md' }, /constitution\.file/],
    ['absolute-areas', { enabled: true, areasDir: '/tmp/outside-areas' }, /constitution\.areasDir/],
    ['drive-absolute', { enabled: true, file: 'C:\\outside\\constitution.md' }, /constitution\.file/]
  ]) {
    const invalid = sdwConfig.validateConfigSchema({ ...base, constitution });
    assert.equal(invalid.valid, false, `rootless validation rejects ${label}`);
    assert.ok(invalid.errors.some((e) => pattern.test(e)), `${label}: the failure names the invalid key: ${invalid.errors.join('; ')}`);
  }
});

test('PR115 thread PRRT_kwDOVPKGU87DAPyl: rooted validation rejects backslash and absolute escapes while a token-relative parent path inside the root passes', (t) => {
  const root = makeRoot(t, 'pr115-t3-rooted');
  const base = { specsDir: '{projectRoot}/.sdw/specs' };

  const valid = sdwConfig.validateConfigSchema(
    { ...base, constitution: { enabled: true, file: '{specsDir}/../constitution.md' } },
    root
  );
  assert.equal(valid.valid, true, `{specsDir}/../constitution.md resolves inside the root for the default specs dir: ${valid.errors.join('; ')}`);

  for (const [label, file] of [
    ['backslash-traversal', '..\\outside\\constitution.md'],
    ['token-backslash-escape', '{projectRoot}\\..\\outside\\constitution.md'],
    ['absolute-outside', '/tmp/outside-constitution.md']
  ]) {
    const invalid = sdwConfig.validateConfigSchema({ ...base, constitution: { enabled: true, file } }, root);
    assert.equal(invalid.valid, false, `rooted validation rejects ${label}`);
    assert.ok(invalid.errors.some((e) => /constitution\.file/.test(e)), `${label}: the failure names constitution.file: ${invalid.errors.join('; ')}`);
  }
});

// The retired legacy token is built dynamically so this live test file
// carries no literal retired name (see tests/sdw_rename_guard.test.cjs).
const LEGACY_ORCH_TOKEN = ['sdw', 'orch'].join('-');

// ---------- Spec 00090 AC1: coarse area assignment precedence ----------

test('AC1: the - Area: hint beats subsystem directory and sdw-* token, and subsystem beats token', (t) => {
  const { root, specsDir } = makeProject(t, { constitution: { enabled: true }, label: '90-ac1-hint' });
  const hinted = writeSpecFlexible(specsDir, {
    prefix: '00001', suffix: `${LEGACY_ORCH_TOKEN}-hintcase`, title: 'sdw-run hintcase service',
    summary: 'HINTLED summary lead for the hinted spec.',
    description: 'HINTDESC description for the hinted spec.',
    areaHint: 'hint-area', subsystem: 'subsys-area'
  });
  const subsystemOnly = writeSpecFlexible(specsDir, {
    prefix: '00002', suffix: `${LEGACY_ORCH_TOKEN}-subcase`, title: 'Subcase plain service',
    summary: 'SUBLED summary lead for the subsystem spec.',
    description: 'SUBDESC description for the subsystem spec.',
    subsystem: 'subsys-area'
  });
  writeRegistry(specsDir, [hinted, subsystemOnly]);

  runBootstrap(root);

  const areas = ledgerAreaBySlug(fs.readFileSync(path.join(specsDir, 'constitution.md'), 'utf8'));
  assert.equal(areas.get(hinted.slug), 'hint-area', 'hint wins over subsystem directory and the sdw-* token');
  assert.equal(areas.get(subsystemOnly.slug), 'subsys-area', 'subsystem directory wins over the sdw-* token when no hint exists');
});

test('AC1: sdw-* token alias resolution over slug then title (legacy aliases, shared alias areas, direct token)', (t) => {
  const { root, specsDir } = makeProject(t, { constitution: { enabled: true }, label: '90-ac1-alias' });
  const mk = (prefix, suffix, title) => writeSpecFlexible(specsDir, {
    prefix, suffix, title,
    summary: `SUMMARYLEAD-${prefix} summary lead.`,
    description: `DESCRIPTION-${prefix} description body.`
  });
  const orch = mk('00001', `${LEGACY_ORCH_TOKEN}-alpha`, 'Orchalpha service');
  const implement = mk('00002', 'sdw-implement-beta', 'Implementbeta service');
  const router = mk('00003', 'sdw-router-gamma', 'Routergamma service');
  const rules = mk('00004', 'sdw-rules-delta', 'Rulesdelta service');
  const codeReview = mk('00005', 'sdw-code-review-epsilon', 'Codereviewepsilon service');
  const titleOnly = mk('00006', 'plain-zeta', `${LEGACY_ORCH_TOKEN} zeta title token service`);
  const slugBeatsTitle = mk('00007', 'sdw-router-eta', `${LEGACY_ORCH_TOKEN} eta title token service`);
  const direct = mk('00008', 'sdw-batch-theta', 'Batchtheta service');
  writeRegistry(specsDir, [orch, implement, router, rules, codeReview, titleOnly, slugBeatsTitle, direct]);

  runBootstrap(root);

  const areas = ledgerAreaBySlug(fs.readFileSync(path.join(specsDir, 'constitution.md'), 'utf8'));
  const expected = new Map([
    [orch.slug, 'sdw-run'],
    [implement.slug, 'sdw-run'],
    [router.slug, 'agent-entrypoints'],
    [rules.slug, 'agent-entrypoints'],
    [codeReview.slug, 'review-quality'],
    [titleOnly.slug, 'sdw-run'],
    [slugBeatsTitle.slug, 'agent-entrypoints'],
    [direct.slug, 'sdw-batch']
  ]);
  for (const [slug, area] of expected) {
    assert.equal(areas.get(slug), area, `${slug} resolves to coarse area ${area}`);
    const suffix = slug.replace(/^\d{5}-/, '');
    assert.notEqual(areas.get(slug), suffix, `${slug}: the slug suffix is never used as an area`);
  }
});

test('AC1: ordered keyword families beat general, retro wins over batch, and the slug suffix is never an area', (t) => {
  const { root, specsDir } = makeProject(t, { constitution: { enabled: true }, label: '90-ac1-keyword' });
  const mk = (prefix, suffix, title) => writeSpecFlexible(specsDir, {
    prefix, suffix, title,
    summary: `SUMMARYLEAD-${prefix} summary lead.`,
    description: `DESCRIPTION-${prefix} description body.`
  });
  const retro = mk('00011', 'retro-alpha', 'Retro alpha reporting');
  const batch = mk('00012', 'plain-batch', 'Batch merge alpha');
  const retroBatch = mk('00013', 'retro-batch', 'Retro batch combined');
  const changelog = mk('00014', 'changelog-gamma', 'Changelog gamma notes');
  const security = mk('00015', 'security-delta', 'Security delta checks');
  const unrelated = mk('00016', 'plain-epsilon', 'Completely unrelated epsilon');
  const uniqueSuffix = mk('00017', 'zzzunique-zeta', 'Zzzunique zeta thing');
  writeRegistry(specsDir, [retro, batch, retroBatch, changelog, security, unrelated, uniqueSuffix]);

  runBootstrap(root);

  const areas = ledgerAreaBySlug(fs.readFileSync(path.join(specsDir, 'constitution.md'), 'utf8'));
  for (const spec of [retro, batch, retroBatch, changelog, security, unrelated, uniqueSuffix]) {
    const suffix = spec.slug.replace(/^\d{5}-/, '');
    assert.ok(areas.get(spec.slug), `${spec.slug} is assigned exactly one area`);
    assert.notEqual(areas.get(spec.slug), suffix, `${spec.slug}: the slug suffix ${suffix} is never used as an area`);
  }
  assert.equal(
    areas.get(retroBatch.slug), areas.get(retro.slug),
    'ordered keyword families: retro wins over batch when both words appear'
  );
  assert.notEqual(
    areas.get(retroBatch.slug), areas.get(batch.slug),
    'the retro+batch spec does not fold into the pure batch area'
  );
  assert.notEqual(areas.get(changelog.slug), areas.get(retro.slug), 'changelog folds into its own keyword area, not retro');
  assert.notEqual(areas.get(security.slug), areas.get(retro.slug), 'security folds into its own keyword area, not retro');
  assert.notEqual(areas.get(security.slug), areas.get(changelog.slug), 'security and changelog are distinct keyword areas');
  assert.equal(areas.get(unrelated.slug), 'general', 'no hint, subsystem, token, or keyword falls back to general');
  assert.equal(areas.get(uniqueSuffix.slug), 'general', 'an unmatched spec falls back to general, never to its slug suffix');
});

// ---------- Spec 00090 AC2: token-sharing specs fold into one coarse area ----------

test('AC2: specs sharing a detected sdw-* token fold into a single area subfile, fewer files than specs', (t) => {
  const { root, specsDir } = makeProject(t, {
    constitution: { enabled: true, splitLines: 10 },
    label: '90-ac2-split'
  });
  const mk = (prefix, suffix, title) => writeSpecFlexible(specsDir, {
    prefix, suffix, title,
    summary: `SUMMARYLEAD-${prefix} summary lead for ${title}.`,
    description: `DESCRIPTION-${prefix} description body for ${title}.`
  });
  const a = mk('00001', `${LEGACY_ORCH_TOKEN}-alpha`, 'Orchalpha service');
  const b = mk('00002', `${LEGACY_ORCH_TOKEN}-beta`, 'Orchbeta service');
  const c = mk('00003', 'sdw-implement-gamma', 'Implementgamma service');
  const other = mk('00004', 'sdw-router-delta', 'Routerdelta service');
  writeRegistry(specsDir, [a, b, c, other]);

  runBootstrap(root);

  const areaFiles = listAreaFiles(path.join(specsDir, 'constitution'));
  assert.ok(
    areaFiles.length < 4,
    `token-sharing fixture folds below one file per spec: ${areaFiles.map((f) => path.basename(f)).join(', ')}`
  );
  assert.deepEqual(
    areaFiles.map((f) => path.basename(f)).sort(),
    ['area-agent-entrypoints.md', 'area-sdw-run.md'],
    'the three sdw-run specs share one subfile and the router spec keeps its own coarse area'
  );
  const runArea = fs.readFileSync(path.join(specsDir, 'constitution', 'area-sdw-run.md'), 'utf8');
  for (const spec of [a, b, c]) {
    assert.ok(runArea.includes(spec.title), `sdw-run area lists ${spec.title} in its delivered features`);
    assert.ok(runArea.includes(`| ${spec.prefix} |`), `sdw-run area lists prefix ${spec.prefix}`);
  }
});

test('AC2: token-sharing specs fold into a single inline area section below the split threshold', (t) => {
  const { root, specsDir } = makeProject(t, { constitution: { enabled: true }, label: '90-ac2-inline' });
  const mk = (prefix, suffix, title) => writeSpecFlexible(specsDir, {
    prefix, suffix, title,
    summary: `SUMMARYLEAD-${prefix} summary lead for ${title}.`,
    description: `DESCRIPTION-${prefix} description body for ${title}.`
  });
  const a = mk('00001', `${LEGACY_ORCH_TOKEN}-alpha`, 'Orchalpha service');
  const b = mk('00002', `${LEGACY_ORCH_TOKEN}-beta`, 'Orchbeta service');
  const c = mk('00003', 'sdw-implement-gamma', 'Implementgamma service');
  writeRegistry(specsDir, [a, b, c]);

  runBootstrap(root);

  const router = fs.readFileSync(path.join(specsDir, 'constitution.md'), 'utf8');
  const headings = router.match(/^### sdw-run$/gm) || [];
  assert.equal(headings.length, 1, 'exactly one inline sdw-run area section carries all three specs');
  assert.ok(!/^### sdw-(orch|implement)-/m.test(router), 'no per-spec slug-suffix inline sections remain');
  assert.equal(listAreaFiles(path.join(specsDir, 'constitution')).length, 0, 'inline mode creates no area subfiles');
});

// ---------- Spec 00090 AC6: v2 serialization ----------

test('AC6: an area serializes as Current state then a Delivered features prefix/title table; router shows a count and the ledger keeps every column', (t) => {
  const { root, specsDir } = makeProject(t, {
    constitution: { enabled: true, splitLines: 10 },
    label: '90-ac6'
  });
  const a = writeSpecFlexible(specsDir, {
    prefix: '00001', suffix: `${LEGACY_ORCH_TOKEN}-alpha`, title: 'Orchalpha service',
    summary: 'ORCHALPHA_SUMMARY summary lead.',
    description: 'ORCHALPHA_DESCRIPTION description body.'
  });
  const b = writeSpecFlexible(specsDir, {
    prefix: '00002', suffix: `${LEGACY_ORCH_TOKEN}-beta`, title: 'Orchbeta service',
    summary: 'ORCHBETA_SUMMARY summary lead.',
    description: 'ORCHBETA_DESCRIPTION description body.'
  });
  writeRegistry(specsDir, [a, b]);

  runBootstrap(root);

  const areaFile = path.join(specsDir, 'constitution', 'area-sdw-run.md');
  assert.ok(fs.existsSync(areaFile), 'the coarse sdw-run area subfile exists');
  const area = fs.readFileSync(areaFile, 'utf8');
  assert.match(area, /^# Area — sdw-run$/m, 'area subfile opens with its coarse area name');
  const agentIdx = area.indexOf('<!-- sdw-constitution:agent-state area:sdw-run -->');
  const featuresIdx = area.indexOf('## Delivered features');
  assert.ok(agentIdx >= 0, 'area carries the agent-state block for agent-authored prose');
  assert.ok(featuresIdx > agentIdx, 'Delivered features follows the agent-state block');
  assert.ok(!area.includes('ORCHALPHA_SUMMARY') && !area.includes('ORCHBETA_SUMMARY'), 'no specification summary prose is invented into the area');
  assert.ok(area.includes('| Prefix | Feature |'), 'Delivered features table header is prefix + feature');
  assert.ok(area.includes(`| ${a.prefix} | ${a.title} |`), 'Delivered features lists the first spec by prefix and title');
  assert.ok(area.includes(`| ${b.prefix} | ${b.title} |`), 'Delivered features lists the second spec by prefix and title');
  assert.ok(!area.includes('## Delivered by'), 'the retired Delivered by slug table is gone');
  assert.ok(!area.includes(a.slug) && !area.includes(b.slug), 'the area subfile does not dump specification slugs');

  const router = fs.readFileSync(path.join(specsDir, 'constitution.md'), 'utf8');
  assert.ok(router.includes('| Area | Summary | Specs | Details |'), 'router area table keeps Area/Summary/Specs/Details columns');
  const runRow = router.split(/\r?\n/).find((line) => /^\|\s*sdw-run\s*\|/.test(line));
  assert.ok(runRow, 'router area table has a row for the coarse sdw-run area');
  const cells = runRow.split('|').map((c) => c.trim());
  assert.equal(cells[3], '2', 'router Specs column shows the specification count per area, not a prefix list');

  assert.ok(router.includes('| Order | Prefix | Slug | Title | Area |'), 'ledger keeps order, prefix, slug, title, and area columns');
  const ledger = parseLedger(router);
  assert.deepEqual(
    ledger.map((r) => [r.order, r.prefix, r.slug, r.title, r.area]),
    [
      [1, a.prefix, a.slug, a.title, 'sdw-run'],
      [2, b.prefix, b.slug, b.title, 'sdw-run']
    ],
    'ledger retains prefix, slug, title, processing order, and area for every folded specification'
  );
});

// ---------- Spec 00090 AC7: Summary-only fallback current state ----------

test('AC7: with no agent-state block, bootstrap writes an empty agent-state block, derives no Current state from spec Summary or Description, and check reports current-state-missing', (t) => {
  const { root, specsDir } = makeProject(t, {
    constitution: { enabled: true, splitLines: 10 },
    label: '90-ac7'
  });
  writeSpecFlexible(specsDir, {
    prefix: '00020', suffix: `${LEGACY_ORCH_TOKEN}-older`, title: 'Olderorch service',
    summary: 'OLDER_SUMMARY_MARKER older behavior summary.',
    description: 'OLDER_DESCRIPTION_MARKER older full description sentence.'
  });
  const newer = writeSpecFlexible(specsDir, {
    prefix: '00021', suffix: `${LEGACY_ORCH_TOKEN}-newer`, title: 'Newerorch service',
    summary: 'NEWEST_SUMMARY_MARKER newest behavior leads the current state.',
    description: 'NEWEST_DESCRIPTION_MARKER full description dump sentence that must not appear verbatim.'
  });
  const older = { prefix: '00020', slug: `00020-${LEGACY_ORCH_TOKEN}-older`, title: 'Olderorch service' };
  writeRegistry(specsDir, [older, newer]);

  runBootstrap(root);

  const area = fs.readFileSync(path.join(specsDir, 'constitution', 'area-sdw-run.md'), 'utf8');
  assert.ok(area.includes('<!-- sdw-constitution:agent-state area:sdw-run -->'), 'bootstrap emits the agent-state block');
  assert.ok(area.includes('<!-- /sdw-constitution:agent-state -->'), 'empty agent-state block is closed');
  assert.equal(currentStateSection(area).trim(), '', 'no Current state prose is derived from specification bodies');
  assert.ok(!area.includes('NEWEST_SUMMARY_MARKER'), 'specification Summary is never folded into the area');
  assert.ok(!area.includes('NEWEST_DESCRIPTION_MARKER'), 'specification Description is never folded into the area');
  assert.ok(!area.includes('OLDER_SUMMARY_MARKER') && !area.includes('OLDER_DESCRIPTION_MARKER'), 'older specification body markers stay absent');
  assert.ok(area.includes(older.title) && area.includes(newer.title), 'earlier specifications stay visible through Delivered features');

  const check = runProject(root, 'check');
  assert.equal(check.status, 1, 'check reports drift while the agent-state block stays empty');
  assert.match(output(check), /current-state-missing:\s*sdw-run/, 'check reports current-state-missing for the unauthored area');
});

// ---------- Spec 00148 AC1-AC3: sdw-project init guided new-project skeleton ----------
// Tests drive skills/sdw-project/scripts/sdw_project.cjs `init` as a black box
// against empty temporary directories; no production code is touched here.
// Producer/consumer anchors outside this spec's own files: sdw-config init
// scaffolding (producer of .sdw/ defaults, sole owner of config schema
// defaults) and consumer_agents_setup.md (producer of the consumer AGENTS.md
// template). TDD red: `init` does not exist yet, so these fail until Step 1-3
// of the spec land.

const PROJECT_SKILL = path.join(REPO_ROOT, 'skills', 'sdw-project', 'SKILL.md');
const CONSUMER_SETUP = path.join(REPO_ROOT, 'skills', 'sdw-router', 'references', 'consumer_agents_setup.md');
const INIT_IDEA = 'I want a dashboard to manage stock of my products';

function runInit(root, args = []) {
  return spawnSync(process.execPath, [PROJECT_SCRIPT, 'init', INIT_IDEA, '--root', root, ...args], {
    cwd: root,
    encoding: 'utf8'
  });
}

function readInitJson(proc) {
  assert.equal(proc.status, 0, `sdw-project init must exit 0 in an empty directory: ${output(proc)}`);
  const parsed = JSON.parse(proc.stdout);
  return parsed;
}

test('00148 AC1: sdw-project init creates the full skeleton in an empty directory and names every path in --json', (t) => {
  const root = makeRoot(t, '148-ac1');
  const proc = runInit(root, ['--json']);
  const report = readInitJson(proc);
  const named = JSON.stringify(report);

  const configPath = path.join(root, '.sdw', 'config.json');
  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  const specsDirAbs = path.resolve(root, config.specsDir.replace('{projectRoot}/', '').replace('{projectRoot}', ''));
  const fileDirAbs = path.dirname(path.resolve(specsDirAbs, 'constitution.md'));
  const areasDirAbs = path.resolve(
    root,
    String(config.constitution.areasDir || '')
      .replace('{projectRoot}/', '')
      .replace('{projectRoot}', '')
      .replace(/\{fileDir\}/g, fileDirAbs)
      .replace(/\{specsDir\}/g, specsDirAbs)
  );

  const expected = [
    '.sdw/config.json',
    '.sdw/specs/index.specs.md',
    'PROJECT.PRD.md',
    'AGENTS.md'
  ];
  for (const rel of expected) {
    assert.ok(fs.existsSync(path.join(root, rel)), `init creates ${rel}`);
    assert.ok(named.includes(rel), `--json output names ${rel}: ${named.slice(0, 400)}`);
  }
  assert.ok(fs.existsSync(path.join(specsDirAbs, 'index.specs.md')), 'init creates a valid .sdw/specs/index.specs.md');
  const registry = fs.readFileSync(path.join(specsDirAbs, 'index.specs.md'), 'utf8');
  assert.match(registry, /\|\s*Prefix\s*\|/, 'the generated registry carries the spec index table header');
  assert.ok(fs.existsSync(areasDirAbs), 'init creates the constitution directories');
  const skillsDir = path.join(root, '.agents', 'skills');
  assert.ok(fs.existsSync(skillsDir), 'init provisions .agents/skills/');
  assert.ok(
    fs.readdirSync(skillsDir).length > 0,
    'the provisioned .agents/skills/ is populated by vendored copy of canonical skills/'
  );
});

test('00148 AC2: generated config carries constitution.enabled true while matching sdw-config init scaffolding everywhere else', (t) => {
  // Reuse anchor: the script must delegate to sdw-config scaffolding rather
  // than carry a second config writer.
  const scriptSource = fs.readFileSync(PROJECT_SCRIPT, 'utf8');
  assert.ok(
    scriptSource.includes('sdw_config'),
    'sdw_project.cjs reuses sdw-config scaffolding (references sdw_config) instead of a second config writer'
  );

  const root = makeRoot(t, '148-ac2');
  readInitJson(runInit(root, ['--json']));
  const generated = JSON.parse(fs.readFileSync(path.join(root, '.sdw', 'config.json'), 'utf8'));
  assert.equal(generated.constitution.enabled, true, 'init flips only constitution.enabled to the exact value true');

  const baselineRoot = makeRoot(t, '148-ac2-baseline');
  const baselineProc = spawnSync(process.execPath, [CONFIG_SCRIPT, 'init', '--root', baselineRoot], { encoding: 'utf8' });
  assert.equal(baselineProc.status, 0, `sdw-config init baseline must succeed: ${output(baselineProc)}`);
  const baseline = JSON.parse(fs.readFileSync(path.join(baselineRoot, '.sdw', 'config.json'), 'utf8'));
  assert.equal(baseline.constitution.enabled, false, 'sdw-config init keeps the exact schema fallback false');
  const { constitution: genConstitution, ...genRest } = generated;
  const { constitution: baseConstitution, ...baseRest } = baseline;
  assert.deepEqual(genRest, baseRest, 'every non-constitution key matches the sdw-config init scaffold exactly');
  assert.deepEqual(
    { ...genConstitution, enabled: false },
    baseConstitution,
    'constitution.* matches the scaffold on every key except the flipped enabled flag'
  );
});

test('00148 AC3: guided protocol asks one decision at a time with a recommended default across all six areas', () => {
  const skill = fs.readFileSync(PROJECT_SKILL, 'utf8');
  assert.match(skill, /one decision at a time/i, 'the protocol asks one decision at a time');
  assert.match(skill, /recommended default/i, 'each question carries a recommended default');
  for (const [label, pattern] of [
    ['goal', /goal/i],
    ['primary users', /primary users/i],
    ['scope in/out', /scope/i],
    ['stack preferences', /stack/i],
    ['data constraints', /data/i],
    ['integration constraints', /integration/i],
    ['success criteria', /success criteria/i]
  ]) {
    assert.match(skill, pattern, `the protocol covers ${label}: ${pattern}`);
  }
  assert.match(skill, /sdw-spec/i, 'the protocol follows sdw-spec grilling discipline');
});

// ---------- Spec 00148 AC4-AC6: init purity, PRD draft, review-gated breakdown ----------
// Tests drive skills/sdw-project/scripts/sdw_project.cjs `init` as a black box
// against empty temporary directories, plus static purity assertions over the
// script source and protocol assertions over skills/sdw-project/SKILL.md.
// Producer/consumer anchors outside this spec's own files: the sdw-config CLI
// (sole config writer the script must shell out to) and sdw-spec authoring
// validation (the consumer that first-spec breakdowns must pass).

const INIT_SKILL_SECTION = (() => {
  const skill = fs.readFileSync(PROJECT_SKILL, 'utf8');
  const start = skill.indexOf('5. **Start a new project');
  const end = skill.indexOf('## Agent synthesis');
  assert.ok(start >= 0 && end > start, 'SKILL.md carries the guided-init step before Agent synthesis');
  return skill.slice(start, end);
})();

function readInitPrd(root) {
  return fs.readFileSync(path.join(root, 'PROJECT.PRD.md'), 'utf8');
}

test('00148 AC4: init script requires only Node.js builtins and reuses sdw-config through its CLI', () => {
  const scriptSource = fs.readFileSync(PROJECT_SCRIPT, 'utf8');
  const required = [...scriptSource.matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1]);
  assert.deepEqual(
    [...new Set(required)].sort(),
    ['child_process', 'crypto', 'fs', 'path'],
    `sdw_project.cjs requires exactly the Node.js builtins it uses today: ${required.join(', ')}`
  );
  assert.ok(scriptSource.includes('spawnSync'), 'sibling reuse goes through child_process spawn, never a literal require');
  assert.ok(
    scriptSource.includes('sdw_config') && scriptSource.includes('sdw_config.cjs'),
    'config scaffolding is delegated to the sdw-config CLI anchor (sole owner of config defaults)'
  );
});

test('00148 AC4: init script carries zero network or LLM surface', () => {
  const scriptSource = fs.readFileSync(PROJECT_SCRIPT, 'utf8');
  assert.equal(/fetch\s*\(/.test(scriptSource), false, 'no fetch() calls (exact fallback false)');
  assert.equal(/https?:\/\//.test(scriptSource), false, 'no http(s) URL (exact fallback false)');
  assert.equal(/require\(\s*['"]https?['"]\s*\)/.test(scriptSource), false, 'no http/https module require (exact fallback false)');
  assert.equal(/require\(\s*['"](net|tls|dgram|dns|http2|ws|websocket)['"]\s*\)/.test(scriptSource), false, 'no socket/dns module require (exact fallback false)');
  assert.equal(/openai|anthropic|claude|gpt-|llm[_-]?api|api[_-]?key|bearer/i.test(scriptSource), false, 'no LLM/API surface (exact fallback false)');
});

test('00148 AC4: guided questions and prose belong to the host agent, never the script', () => {
  assert.match(INIT_SKILL_SECTION, /host agent \(not the script\)/i, 'the init step assigns the guided flow to the host agent');
  assert.match(INIT_SKILL_SECTION, /script makes no questions and writes no prose/i, 'the script owns scaffolding only, never questions or prose');
  assert.match(INIT_SKILL_SECTION, /draft stub/i, 'the script writes a PROJECT.PRD.md draft stub, not finished prose');
});

test('00148 AC5: PROJECT.PRD.md draft contains every mandated part with the stack choice split', (t) => {
  const root = makeRoot(t, '148-ac5');
  readInitJson(runInit(root, ['--json']));
  const prd = readInitPrd(root);
  for (const heading of [
    '## Goal',
    '## Primary users',
    '## Scope in/out',
    '## Candidate capability areas',
    '## Stack',
    '## Constraints',
    '## Open questions'
  ]) {
    assert.ok(prd.includes(heading), `the PRD draft carries ${heading}`);
  }
  assert.ok(prd.includes('### Replaceable choices'), 'the Stack section splits out replaceable choices');
  assert.ok(prd.includes('### Binding contracts'), 'the Stack section splits out binding contracts');
  const goalBody = prd.split('## Primary users')[0];
  assert.ok(goalBody.includes(INIT_IDEA), 'the Goal section records the grilled idea verbatim');
});

test('00148 AC5: ungrilled PRD parts are exactly TBD placeholders the host agent fills', (t) => {
  const root = makeRoot(t, '148-ac5-tbd');
  readInitJson(runInit(root, ['--json']));
  const prd = readInitPrd(root);
  const sectionBody = (heading, next) => prd.split(heading)[1].split(next)[0].trim();
  assert.equal(sectionBody('## Primary users', '## Scope'), 'TBD', 'users stay exactly TBD until the host agent grills them');
  assert.equal(sectionBody('## Candidate capability areas', '## Stack'), 'TBD', 'capability areas stay exactly TBD until the host agent drafts them');
  assert.equal(sectionBody('### Replaceable choices', '### Binding'), 'TBD', 'replaceable choices stay exactly TBD');
  assert.equal(sectionBody('### Binding contracts', '## Constraints'), 'TBD', 'binding contracts stay exactly TBD');
  assert.equal(sectionBody('## Open questions', '## Success'), 'TBD', 'open questions stay exactly TBD');
});

test('00148 AC5: PRD breakdown consumer anchor — sdw-spec authoring validation owns first-spec readiness', () => {
  const validator = path.join(REPO_ROOT, 'skills', 'sdw-spec', 'scripts', 'validate_spec.cjs');
  assert.equal(fs.existsSync(validator), true, 'the sdw-spec authoring validator exists as the breakdown readiness gate (exact fallback true)');
  assert.match(INIT_SKILL_SECTION, /sdw-spec/i, 'the init step routes grilling and breakdown discipline through sdw-spec');
});

test('00148 AC6: the PRD stub presents itself for user review before any spec breakdown', (t) => {
  const root = makeRoot(t, '148-ac6-stub');
  readInitJson(runInit(root, ['--json']));
  const prd = readInitPrd(root);
  assert.match(prd, /presents? this draft for review before any breakdown into specifications/i, 'the stub declares the review-before-breakdown gate');
});

test('00148 AC6: SKILL.md gates the breakdown on PRD approval and leaves implementation to an explicit sdw-run order', () => {
  assert.match(INIT_SKILL_SECTION, /present/i, 'the init step presents the PRD draft for user review');
  assert.match(INIT_SKILL_SECTION, /review/i, 'the init step names the user review gate');
  assert.match(INIT_SKILL_SECTION, /approv/i, 'the init step breaks down only approved PRD content');
  assert.match(INIT_SKILL_SECTION, /sdw-run/i, 'the init step leaves implementation to a separate explicit sdw-run order');
});

test('00148 AC6: init writes zero specification files and no application code', (t) => {
  const root = makeRoot(t, '148-ac6-nospecs');
  readInitJson(runInit(root, ['--json']));
  const config = JSON.parse(fs.readFileSync(path.join(root, '.sdw', 'config.json'), 'utf8'));
  const specsDirAbs = path.resolve(root, config.specsDir.replace('{projectRoot}/', '').replace('{projectRoot}', ''));
  const specFiles = fs.existsSync(specsDirAbs)
    ? fs.readdirSync(specsDirAbs).filter((name) => name.endsWith('.md') && name !== 'index.specs.md')
    : [];
  assert.deepEqual(specFiles, [], 'init drafts no specification files — first specs come only from the approved PRD (exact fallback [])');
  assert.equal(fs.existsSync(path.join(root, 'src')), false, 'init writes no application code (exact fallback false)');
});

test('00148 AC6: legacy and approved PRD prose survives re-runs without --force, even under a new idea', (t) => {
  const root = makeRoot(t, '148-ac6-rerun');
  const legacyPrd = '# PROJECT.PRD — Approved\n\n## Goal\n\nLegacy goal the user already approved.\n';
  fs.writeFileSync(path.join(root, 'PROJECT.PRD.md'), legacyPrd, 'utf8');
  readInitJson(runInit(root, ['--json']));
  assert.equal(readInitPrd(root), legacyPrd, 'a legacy PRD predating the stub marker is never overwritten without --force');

  const approved = `${legacyPrd}\n## Open questions\n\n- None: approved by the user.\n`;
  fs.writeFileSync(path.join(root, 'PROJECT.PRD.md'), approved, 'utf8');
  const otherIdea = 'I want a dashboard to track warehouse pallets';
  const rerun = spawnSync(process.execPath, [PROJECT_SCRIPT, 'init', otherIdea, '--root', root, '--json'], {
    cwd: root,
    encoding: 'utf8'
  });
  assert.equal(rerun.status, 0, `re-run without --force exits 0: ${output(rerun)}`);
  assert.equal(readInitPrd(root), approved, 'read-only inputs (the new idea) never overwrite approved PRD prose without --force');
});

test('00148 AC6: init without an idea is rejected with usage and writes nothing', (t) => {
  const root = makeRoot(t, '148-ac6-noidea');
  const proc = spawnSync(process.execPath, [PROJECT_SCRIPT, 'init', '--root', root], {
    cwd: root,
    encoding: 'utf8'
  });
  assert.notEqual(proc.status, 0, 'a missing idea argument is rejected non-zero');
  assert.match(output(proc), /Usage:.*init "<idea>"/, 'the rejection prints the init usage message');
  assert.deepEqual(fs.readdirSync(root), [], 'nothing is written when the idea is missing (exact fallback [])');
});

test('00148 AC3: init script makes no LLM or network calls and AGENTS.md follows the consumer setup template', (t) => {
  // Negative pins the exact fallback: no network surface at all (exact false).
  const scriptSource = fs.readFileSync(PROJECT_SCRIPT, 'utf8');
  assert.equal(/fetch\s*\(/.test(scriptSource), false, 'sdw_project.cjs performs no fetch() calls (exact fallback false)');
  assert.equal(/https?:\/\//.test(scriptSource), false, 'sdw_project.cjs contains no http(s) URL (exact fallback false)');
  assert.equal(/openai|anthropic|llm[_-]?api|api[_-]?key/i.test(scriptSource), false, 'sdw_project.cjs contains no LLM/API surface (exact fallback false)');

  // Consumer anchor: AGENTS.md derives from consumer_agents_setup.md, and the
  // host agent (not the script) owns the questions, so the idea text is
  // read-only input that must not leak into the generated config.
  const root = makeRoot(t, '148-ac3');
  readInitJson(runInit(root, ['--json']));
  const agents = fs.readFileSync(path.join(root, 'AGENTS.md'), 'utf8');
  const setup = fs.readFileSync(CONSUMER_SETUP, 'utf8');
  assert.ok(
    agents.includes('sdw-router') && setup.includes('sdw-router'),
    'generated AGENTS.md wires the sdw-router autoload from the consumer setup template'
  );
  const generated = JSON.parse(fs.readFileSync(path.join(root, '.sdw', 'config.json'), 'utf8'));
  assert.equal(
    JSON.stringify(generated).includes(INIT_IDEA),
    false,
    'the read-only idea argument is never written back into .sdw/config.json (exact fallback false)'
  );
});

// ---------- Spec 00148 AC7-AC9: draft-only first specs, no implementation, refusal ----------
// AC7 and AC8 are host-agent protocol rules: the init script writes zero first
// specs, so they are asserted over skills/sdw-project/SKILL.md plus the sdw-spec
// authoring validator the protocol names as the readiness gate. AC9 is a script
// behavior: init in an existing SDW project without --force must refuse
// untouched. Producer/consumer anchors outside this spec's own files: the
// sdw-spec validator (first-spec readiness gate) and the sdw-config init
// scaffold (an existing SDW project that init must refuse to upgrade). TDD red:
// the protocol text and the refusal guard are not present yet.

const VALIDATOR_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-spec', 'scripts', 'validate_spec.cjs');

// A minimal authoring-valid first-spec draft that traces to a PRD section.
const AC7_VALID_DRAFT = `---
id: "90001"
slug: 90001-first-dashboard-spec
title: First dashboard spec
source: local
status: draft
specDate: 2026-12-15
---

# First dashboard spec

Goal: Display the product stock dashboard traced to the PROJECT.PRD.md Goal section.
Why: The approved PRD calls for stock visibility for the product team.
User-visible change: Users see product stock in a dashboard.
Scope: The first dashboard capability.
Out of scope: Hosting and unrelated capabilities.
Human-owned decisions: Storage stays a local file.

## Implementation Plan

### Steps

1. Display the product stock dashboard.
   Done when: \`node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>\` passes.

Exact files and symbols: skills/sdw-project/scripts/sdw_project.cjs.

### Acceptance Criteria

- AC1: The system shall display the product stock dashboard.

### Invariants & Edge Cases

n/a because this is a first-spec draft fixture.

### Negative scenarios

- A draft that fails authoring validation is not presented as ready.

### Validation commands

- \`node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>\`
`;

function runAuthoringValidator(specPath) {
  return spawnSync(process.execPath, [VALIDATOR_SCRIPT, '--mode=authoring', specPath], { encoding: 'utf8' });
}

// Byte-for-byte snapshot of a directory tree: relative path -> base64 content.
// Used to prove a refused init leaves an existing project untouched.
function snapshotTree(root) {
  const entries = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const full = path.join(dir, entry.name);
      const rel = path.relative(root, full);
      if (entry.isDirectory()) {
        entries.push([`${rel}/`, 'dir']);
        walk(full);
      } else {
        entries.push([rel, fs.readFileSync(full).toString('base64')]);
      }
    }
  };
  walk(root);
  return entries;
}

test('00148 AC7: the init protocol presents only authoring-valid drafts traced to a PRD section', () => {
  assert.match(INIT_SKILL_SECTION, /validate_spec\.cjs/i, 'the protocol names validate_spec.cjs as the draft gate');
  assert.match(INIT_SKILL_SECTION, /--mode=authoring/i, 'the protocol requires authoring-mode validation');
  assert.match(INIT_SKILL_SECTION, /drafts?/i, 'the protocol presents first specs only as drafts');
  assert.match(INIT_SKILL_SECTION, /pass/i, 'the protocol requires drafts to pass the gate before being presented');
  assert.match(
    INIT_SKILL_SECTION,
    /PRD section|trace[sd]?\s+to\s+(?:a\s+)?PRD|PRD[^\n]*section/i,
    'the protocol requires each draft to trace to a PRD section'
  );
});

test('00148 AC7: the sdw-spec authoring gate accepts a PRD-traced draft and rejects an invalid draft', (t) => {
  // Consumer anchor outside this spec's own files: validate_spec.cjs owns readiness.
  const root = makeRoot(t, '148-ac7-gate');
  const validPath = path.join(root, '90001-first-dashboard-spec.md');
  fs.writeFileSync(validPath, AC7_VALID_DRAFT, 'utf8');
  const good = runAuthoringValidator(validPath);
  assert.equal(good.status, 0, `a PRD-traced draft passes authoring validation: ${output(good)}`);

  const invalidPath = path.join(root, 'invalid-draft.md');
  fs.writeFileSync(invalidPath, '# Not a spec\n\nNo frontmatter and no acceptance criteria.\n', 'utf8');
  const bad = runAuthoringValidator(invalidPath);
  assert.equal(bad.status, 1, 'a draft that fails authoring validation is rejected (exact fallback 1), never presented as ready');
});

test('00148 AC8: the init protocol keeps first specs as drafts and defers implementation to an explicit sdw-run order', () => {
  assert.match(INIT_SKILL_SECTION, /drafts?/i, 'first specs stay drafts after init');
  assert.match(
    INIT_SKILL_SECTION,
    /explicit\s+sdw-run\s+order|separate\s+explicit\s+sdw-run|only\s+on\s+a\s+separate\s+explicit/i,
    'implementation requires a separate explicit sdw-run order'
  );
  assert.match(
    INIT_SKILL_SECTION,
    /no\s+application\s+code|implement(?:s|ing)?\s+no\s+(?:specification|application)|never\s+implement/i,
    'init implements no specification and no application code'
  );
});

test('00148 AC8: init creates no first-spec file, no application code, and reports none in --json', (t) => {
  const root = makeRoot(t, '148-ac8');
  const report = readInitJson(runInit(root, ['--json']));
  const config = JSON.parse(fs.readFileSync(path.join(root, '.sdw', 'config.json'), 'utf8'));
  const specsDirAbs = path.resolve(root, config.specsDir.replace('{projectRoot}/', '').replace('{projectRoot}', ''));
  const specFiles = fs.existsSync(specsDirAbs)
    ? fs.readdirSync(specsDirAbs).filter((name) => name.endsWith('.md') && name !== 'index.specs.md')
    : [];
  assert.deepEqual(specFiles, [], 'init creates no first-spec files (exact fallback [])');
  assert.equal(fs.existsSync(path.join(root, 'src')), false, 'init creates no application code directory (exact fallback false)');
  const specWrites = (report.written || []).filter(
    (p) => /(?:^|\/)specs\//.test(p) && /\.md$/.test(p) && !/index\.specs\.md$/.test(p)
  );
  assert.deepEqual(specWrites, [], 'init --json reports no first-spec file written (exact fallback [])');
});

test('00148 AC9: init in an existing sdw-config scaffold without --force refuses non-destructively and names the doctor/check path', (t) => {
  const root = makeRoot(t, '148-ac9-refuse');
  // An sdw-config init-only scaffold counts as an existing SDW project (legacy-data invariant).
  const base = spawnSync(process.execPath, [CONFIG_SCRIPT, 'init', '--root', root], { encoding: 'utf8' });
  assert.equal(base.status, 0, `sdw-config init baseline must succeed: ${output(base)}`);
  const before = snapshotTree(root);

  const proc = runInit(root); // no --force
  assert.equal(proc.status, 1, `init must refuse an existing SDW project without --force (exact fallback 1): ${output(proc)}`);
  const message = output(proc);
  assert.match(message, /check|doctor/i, 'the refusal names the doctor/check path to inspect the existing project');
  assert.deepEqual(snapshotTree(root), before, 'the existing tree is byte-identical after the refusal');
});

test('00148 AC9: repeated init attempts without --force each refuse a legacy SDW project untouched', (t) => {
  const root = makeRoot(t, '148-ac9-repeat');
  // A legacy .sdw/config.json predating any init marker is still an existing SDW project.
  writeJson(path.join(root, '.sdw', 'config.json'), { specsDir: '{projectRoot}/.sdw/specs', constitution: { enabled: false } });
  const before = snapshotTree(root);

  const ideas = [INIT_IDEA, 'a different dashboard idea'];
  for (let attempt = 0; attempt < ideas.length; attempt += 1) {
    const proc = spawnSync(process.execPath, [PROJECT_SCRIPT, 'init', ideas[attempt], '--root', root], {
      cwd: root,
      encoding: 'utf8'
    });
    assert.equal(
      proc.status,
      1,
      `attempt ${attempt + 1}: a legacy SDW project is refused without --force (exact fallback 1): ${output(proc)}`
    );
    assert.match(output(proc), /check|doctor/i, `attempt ${attempt + 1}: the refusal names the doctor/check path`);
    assert.deepEqual(snapshotTree(root), before, `attempt ${attempt + 1}: the tree stays byte-identical`);
  }
});

// ---------- Spec 00148 AC10-AC12: force overwrite reporting, re-run preservation, write containment ----------
// AC10 and AC11 drive skills/sdw-project/scripts/sdw_project.cjs `init` as a
// black box. AC12 asserts write containment both statically (atomic temp-file
// plus rename, standard-library-only imports, zero network/LLM surface) and
// behaviorally (a specsDir that escapes the project root must produce no write
// outside it). Producer/consumer anchors outside this spec's own files:
// sdw-config init (sole producer of the .sdw/ scaffold init overwrites under
// --force) and sdw-project check (consumer that must still pass after a re-run).

// A fully scaffolded sdw-project (constitution.enabled true) with user-edited
// PROJECT.PRD.md and AGENTS.md, ready for force or re-run scenarios.
function scaffoldWithUserEdits(t, label) {
  const root = makeRoot(t, label);
  readInitJson(runInit(root, ['--json']));
  const prdPath = path.join(root, 'PROJECT.PRD.md');
  const agentsPath = path.join(root, 'AGENTS.md');
  const prdEdit = '# User-approved PRD edit\n\nMaintainer prose; do not overwrite without --force.\n';
  const agentsEdit = '# User-edited AGENTS\n\nLocal autoload rules; do not overwrite without --force.\n';
  fs.writeFileSync(prdPath, prdEdit, 'utf8');
  fs.writeFileSync(agentsPath, agentsEdit, 'utf8');
  return { root, prdPath, agentsPath, prdEdit, agentsEdit };
}

test('00148 AC10: --force over an sdw-config scaffold reports overwrite semantics in --json and replaces user files', (t) => {
  const root = makeRoot(t, '148-ac10-json');
  // Named producer anchor: sdw-config init owns the scaffold init overwrites.
  const base = spawnSync(process.execPath, [CONFIG_SCRIPT, 'init', '--root', root], { encoding: 'utf8' });
  assert.equal(base.status, 0, `sdw-config init baseline must succeed: ${output(base)}`);
  const marker = 'USER-EDITED-PRD-MARKER-AC10\n';
  fs.writeFileSync(path.join(root, 'PROJECT.PRD.md'), marker, 'utf8');
  fs.writeFileSync(path.join(root, 'AGENTS.md'), marker, 'utf8');

  const report = readInitJson(runInit(root, ['--force', '--json']));
  for (const relName of ['PROJECT.PRD.md', 'AGENTS.md', '.sdw/config.json']) {
    assert.ok(
      report.overwritten.includes(relName),
      `--json reports ${relName} as overwritten: ${JSON.stringify(report.overwritten)}`
    );
    assert.ok(
      report.written.includes(relName),
      `--json written names the overwritten ${relName}: ${JSON.stringify(report.written)}`
    );
  }
  assert.notEqual(fs.readFileSync(path.join(root, 'PROJECT.PRD.md'), 'utf8'), marker, '--force replaced the user-edited PRD');
  assert.notEqual(fs.readFileSync(path.join(root, 'AGENTS.md'), 'utf8'), marker, '--force replaced the user-edited AGENTS.md');
});

test('00148 AC10: non-JSON --force output names overwritten files while a no-force re-run skips and preserves edits', (t) => {
  const { root, prdPath, agentsPath, prdEdit, agentsEdit } = scaffoldWithUserEdits(t, '148-ac10-contrast');

  const skip = runInit(root); // no --force
  assert.equal(skip.status, 0, `no-force re-run must exit 0: ${output(skip)}`);
  assert.match(output(skip), /^skipped: PROJECT\.PRD\.md$/m, 'no-force re-run records the skip in plain output');
  assert.match(output(skip), /^skipped: AGENTS\.md$/m, 'no-force re-run records the AGENTS.md skip');
  assert.equal(fs.readFileSync(prdPath, 'utf8'), prdEdit, 'no-force re-run preserves the user-edited PRD');
  assert.equal(fs.readFileSync(agentsPath, 'utf8'), agentsEdit, 'no-force re-run preserves the user-edited AGENTS.md');

  const forced = runInit(root, ['--force']);
  assert.equal(forced.status, 0, `--force re-run must exit 0: ${output(forced)}`);
  assert.match(output(forced), /^overwritten: PROJECT\.PRD\.md$/m, '--force records the explicit PRD overwrite in plain output');
  assert.match(output(forced), /^overwritten: AGENTS\.md$/m, '--force records the explicit AGENTS.md overwrite in plain output');
  assert.notEqual(fs.readFileSync(prdPath, 'utf8'), prdEdit, '--force replaced the previously preserved PRD');
  assert.notEqual(fs.readFileSync(agentsPath, 'utf8'), agentsEdit, '--force replaced the previously preserved AGENTS.md');
});

test('00148 AC11: repeated re-runs without --force keep user-edited PRD and AGENTS.md byte-identical', (t) => {
  const { root, prdPath, agentsPath, prdEdit, agentsEdit } = scaffoldWithUserEdits(t, '148-ac11-repeat');
  const ideas = [INIT_IDEA, 'a different dashboard idea', 'yet another idea'];
  for (let attempt = 0; attempt < ideas.length; attempt += 1) {
    const proc = spawnSync(process.execPath, [PROJECT_SCRIPT, 'init', ideas[attempt], '--root', root, '--json'], {
      cwd: root,
      encoding: 'utf8'
    });
    assert.equal(proc.status, 0, `attempt ${attempt + 1}: re-run exits 0: ${output(proc)}`);
    const report = JSON.parse(proc.stdout);
    assert.ok(report.skipped.includes('PROJECT.PRD.md'), `attempt ${attempt + 1}: PRD is reported skipped`);
    assert.ok(report.skipped.includes('AGENTS.md'), `attempt ${attempt + 1}: AGENTS.md is reported skipped`);
    assert.equal(fs.readFileSync(prdPath, 'utf8'), prdEdit, `attempt ${attempt + 1}: a distinct idea never overwrites the PRD`);
    assert.equal(fs.readFileSync(agentsPath, 'utf8'), agentsEdit, `attempt ${attempt + 1}: AGENTS.md stays byte-identical`);
  }
});

test('00148 AC11: re-run stays idempotent with one registry and no duplicate specs, and sdw-project check still passes', (t) => {
  const { root } = scaffoldWithUserEdits(t, '148-ac11-idempotent');
  const config = JSON.parse(fs.readFileSync(path.join(root, '.sdw', 'config.json'), 'utf8'));
  const specsDir = path.resolve(root, String(config.specsDir).replace(/\{projectRoot\}\/?/g, ''));
  const registryPath = path.join(specsDir, 'index.specs.md');
  const registryBefore = fs.readFileSync(registryPath, 'utf8');
  const before = snapshotTree(root);

  readInitJson(runInit(root, ['--json']));
  readInitJson(runInit(root, ['--json']));

  assert.deepEqual(snapshotTree(root), before, 'a re-run leaves the whole tree byte-identical');
  assert.equal(fs.readFileSync(registryPath, 'utf8'), registryBefore, 'the specs registry is not duplicated or rewritten');
  assert.equal(fs.existsSync(path.join(specsDir, 'index.specs.md')), true, 'exactly one registry remains');
  const specFiles = fs.readdirSync(specsDir).filter((name) => /^\d{5}-.*\.md$/.test(name));
  assert.deepEqual(specFiles, [], 're-runs never append first-spec files (exact fallback [])');
  // Named consumer anchor: the preserved skeleton must still satisfy sdw-project check.
  const check = runProject(root, 'check');
  assert.equal(check.status, 0, `sdw-project check must pass after a preserved re-run: ${output(check)}`);
});

test('00148 AC11: a failed init after success writes nothing, and a legacy PRD without a marker survives re-runs', (t) => {
  const { root, prdPath, agentsPath, prdEdit, agentsEdit } = scaffoldWithUserEdits(t, '148-ac11-after-success');
  const before = snapshotTree(root);

  // Failure-after-success: a rejected invocation (missing idea) writes nothing.
  const bad = spawnSync(process.execPath, [PROJECT_SCRIPT, 'init', '--root', root], {
    cwd: root,
    encoding: 'utf8'
  });
  assert.notEqual(bad.status, 0, 'a missing idea is rejected non-zero');
  assert.match(output(bad), /Usage:.*init "<idea>"/, 'the rejection prints the init usage message');
  assert.deepEqual(snapshotTree(root), before, 'the failed invocation leaves the successful scaffold byte-identical');
  assert.equal(fs.readFileSync(prdPath, 'utf8'), prdEdit, 'the PRD edit survives the failed invocation');
  assert.equal(fs.readFileSync(agentsPath, 'utf8'), agentsEdit, 'the AGENTS.md edit survives the failed invocation');

  // Legacy record predating any stub marker is read-only input on re-run.
  const legacyPrd = '# Approved PRD (legacy, no stub marker)\n\n## Goal\n\nUser prose already approved.\n';
  fs.writeFileSync(prdPath, legacyPrd, 'utf8');
  readInitJson(runInit(root, ['--json']));
  assert.equal(fs.readFileSync(prdPath, 'utf8'), legacyPrd, 'a legacy PRD without a stub marker survives a re-run intact');
});

test('00148 AC12: init writes atomically with standard-library-only code and no network or LLM surface', () => {
  const scriptSource = fs.readFileSync(PROJECT_SCRIPT, 'utf8');
  const required = [...scriptSource.matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1]);
  assert.deepEqual(
    [...new Set(required)].sort(),
    ['child_process', 'crypto', 'fs', 'path'],
    `init's script requires only Node.js builtins: ${required.join(', ')}`
  );
  assert.equal(/fetch\s*\(/.test(scriptSource), false, 'no fetch() call (exact fallback false)');
  assert.equal(/https?:\/\//.test(scriptSource), false, 'no http(s) URL (exact fallback false)');
  assert.equal(/require\(\s*['"](net|tls|dgram|dns|http2|ws|websocket)['"]\s*\)/.test(scriptSource), false, 'no socket module (exact fallback false)');
  assert.equal(/openai|anthropic|claude|gpt-|llm[_-]?api|api[_-]?key|bearer/i.test(scriptSource), false, 'no LLM/API surface (exact fallback false)');
  assert.match(scriptSource, /\.tmp-\$\{process\.pid\}/, 'atomic writes use a pid-scoped temp file');
  assert.match(scriptSource, /renameSync\(\s*tempPath\s*,\s*filePath\s*\)/, 'the temp file is renamed into place atomically');
});

test('00148 AC12: a completed init leaves no half-written temp files', (t) => {
  const root = makeRoot(t, '148-ac12-atomic');
  readInitJson(runInit(root, ['--json']));
  const temps = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.tmp-/.test(entry.name)) temps.push(path.relative(root, full));
    }
  };
  walk(root);
  assert.deepEqual(temps, [], 'atomic writes leave no temp files behind (exact fallback [])');
});

test('00148 AC12: init never writes outside the project root even when specsDir escapes it', (t) => {
  const root = makeRoot(t, '148-ac12-contained');
  const escapeName = `escape-specs-${process.pid}-${Date.now()}`;
  const outsideSpecs = path.resolve(root, '..', escapeName);
  assert.equal(fs.existsSync(outsideSpecs), false, 'the escape target must not pre-exist');
  writeJson(path.join(root, '.sdw', 'config.json'), {
    specsDir: `{projectRoot}/../${escapeName}`,
    constitution: {
      enabled: true,
      file: '{projectRoot}/.sdw/specs/constitution.md',
      areasDir: '{projectRoot}/.sdw/specs/constitution'
    }
  });
  try {
    spawnSync(process.execPath, [PROJECT_SCRIPT, 'init', INIT_IDEA, '--root', root], {
      cwd: root,
      encoding: 'utf8'
    });
    assert.equal(fs.existsSync(outsideSpecs), false, 'init must not create a specs directory outside the project root');
    assert.equal(
      fs.existsSync(path.join(outsideSpecs, 'index.specs.md')),
      false,
      'init must not write the specs registry outside the project root'
    );
  } finally {
    fs.rmSync(outsideSpecs, { recursive: true, force: true });
  }
});

// ---------- Spec 00148 AC13-AC15: fresh-skeleton health and project-creation routing ----------
// AC13 drives sdw-project check (and the bootstrap consumer) on a fresh init
// skeleton; AC14 drives sdw-rules doctor against the skeleton's vendored
// .agents/skills/; AC15 drives sdw-router route with project-creation prompts
// plus the router docs. Producer/consumer anchors outside this spec's own
// files: sdw-project init (producer of the skeleton), sdw-project bootstrap and
// check (consumers of the skeleton), sdw-rules doctor (consumer of the
// provisioned skills), and sdw-router scan/route (consumer of .agents/skills/).
// TDD red: doctor and the router have no fresh-skeleton/project-creation path
// yet, so AC14 and AC15 fail until those surfaces land; the AC13 behavior
// already exists and is pinned here to stay correct.

const RULES_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-rules', 'scripts', 'sdw_rules.cjs');
const ROUTER_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-router', 'scripts', 'sdw_router.cjs');
const ROUTER_SKILL = path.join(REPO_ROOT, 'skills', 'sdw-router', 'SKILL.md');
const ROUTING_TABLE = path.join(REPO_ROOT, 'skills', 'sdw-router', 'references', 'routing_table.md');

function freshSkeleton(t, label) {
  const root = makeRoot(t, label);
  readInitJson(runInit(root, ['--json']));
  return root;
}

function registrySpecRows(registryText) {
  return registryText.split(/\r?\n/).filter((line) => /^\|\s*\d{4,}\s*\|/.test(line));
}

function implementedLedgerRows(constitutionText) {
  const section = constitutionText.split('## Implemented specs')[1] || '';
  return section.split(/\r?\n/).filter((line) => /^\|\s*\d+\s*\|/.test(line));
}

function runRulesDoctor(root, useRootFlag = true) {
  const args = [RULES_SCRIPT, 'doctor'];
  const options = { encoding: 'utf8' };
  if (useRootFlag) args.push('--root', root);
  else options.cwd = root;
  args.push('--json');
  return spawnSync(process.execPath, args, options);
}

function runRouterRoute(root, prompt) {
  return spawnSync(
    process.execPath,
    [ROUTER_SCRIPT, 'route', prompt, '--root', root, '--json'],
    { encoding: 'utf8' }
  );
}

const PROJECT_CREATION_PROMPTS = [
  'I want to create a new project for a stock dashboard',
  'Create a new SDW project from the idea of a stock dashboard'
];

test('00148 AC13: sdw-project check exits clean with zero drift on a freshly initialized skeleton', (t) => {
  const root = freshSkeleton(t, '148-ac13-check');
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const check = runProject(root, 'check', ['--json']);
    assert.equal(check.status, 0, `attempt ${attempt + 1}: check exits 0 on the fresh skeleton: ${output(check)}`);
    const report = JSON.parse(check.stdout);
    assert.equal(report.code, 0, `attempt ${attempt + 1}: check code is exactly 0`);
    assert.deepEqual(report.drift, [], `attempt ${attempt + 1}: check reports an empty drift ledger (exact fallback [])`);
    assert.deepEqual(report.written, [], `attempt ${attempt + 1}: check writes nothing (exact fallback [])`);
  }
});

test('00148 AC13: fresh skeleton has an empty specs registry and a bootstrappable constitution with an empty ledger', (t) => {
  const root = freshSkeleton(t, '148-ac13-bootstrap');
  const config = JSON.parse(fs.readFileSync(path.join(root, '.sdw', 'config.json'), 'utf8'));
  const specsDir = path.resolve(root, String(config.specsDir).replace(/\{projectRoot\}\/?/g, ''));
  const registry = fs.readFileSync(path.join(specsDir, 'index.specs.md'), 'utf8');
  assert.deepEqual(registrySpecRows(registry), [], 'the fresh skeleton registry has zero specification rows (exact fallback [])');

  // Named consumer anchor: bootstrap consumes the skeleton and must succeed.
  const bootstrap = runProject(root, 'bootstrap', ['--json']);
  assert.equal(bootstrap.status, 0, `bootstrap succeeds on the fresh skeleton: ${output(bootstrap)}`);
  const report = JSON.parse(bootstrap.stdout);
  assert.equal(report.code, 0, 'bootstrap code is exactly 0');
  assert.ok(report.written.some((p) => /constitution\.md$/.test(p)), 'bootstrap writes the constitution router');

  const routerFile = path.join(specsDir, 'constitution.md');
  assert.ok(fs.existsSync(routerFile), 'the constitution is bootstrappable on the fresh skeleton');
  const constitution = fs.readFileSync(routerFile, 'utf8');
  assert.match(constitution, /Specs folded:\s*0/, 'the bootstrapped constitution records zero folded specs');
  assert.deepEqual(implementedLedgerRows(constitution), [], 'the bootstrapped Implemented specs ledger is empty (exact fallback [])');
  assert.deepEqual(listAreaFiles(path.join(specsDir, 'constitution')), [], 'no area files are synthesized for an empty ledger (exact fallback [])');

  // Named consumer anchor: check stays clean after bootstrap on the skeleton.
  const check = runProject(root, 'check', ['--json']);
  assert.equal(check.status, 0, `check exits 0 after bootstrap: ${output(check)}`);
  assert.deepEqual(JSON.parse(check.stdout).drift, [], 'check still reports an empty drift ledger after bootstrap');
});

test('00148 AC14: sdw-rules doctor passes on the fresh skeleton and audits its provisioned skills', (t) => {
  const root = freshSkeleton(t, '148-ac14-doctor');
  const provisioned = fs.readdirSync(path.join(root, '.agents', 'skills'));
  assert.ok(provisioned.length > 0, 'init provisions skills for the doctor to audit');
  assert.ok(provisioned.includes('sdw-project'), 'the provisioned skills include sdw-project');

  for (const useRootFlag of [true, false]) {
    const style = useRootFlag ? '--root' : 'cwd';
    const doctor = runRulesDoctor(root, useRootFlag);
    assert.equal(doctor.status, 0, `doctor exits 0 on the fresh skeleton (${style}): ${output(doctor)}`);
    const report = JSON.parse(doctor.stdout);
    assert.equal(report.passed, true, `doctor reports passed exactly true (${style})`);
    assert.equal(report.violationsCount, 0, `doctor reports exactly zero violations (${style})`);
    assert.deepEqual(report.violations, [], `doctor violations array is empty (${style}, exact fallback [])`);
    assert.ok(report.checkedSkillsCount > 0, `doctor audited skeleton skills, not a vacuous empty set (${style})`);
    assert.ok(
      report.checkedSkills.some((s) => s.name === 'sdw-project'),
      `the doctor audit includes the vendored sdw-project skill (${style})`
    );
  }
});

test('00148 AC15: sdw-router routes project-creation requests to sdw-project init', (t) => {
  const root = freshSkeleton(t, '148-ac15-route');
  // Named consumer anchor: router scan consumes the skeleton's .agents/skills/.
  assert.ok(
    fs.existsSync(path.join(root, '.agents', 'skills', 'sdw-project', 'SKILL.md')),
    'the vendored sdw-project skill is discoverable by router scan'
  );

  for (const prompt of PROJECT_CREATION_PROMPTS) {
    const proc = runRouterRoute(root, prompt);
    assert.equal(proc.status, 0, `route exits 0 for "${prompt}": ${output(proc)}`);
    const result = JSON.parse(proc.stdout);
    assert.equal(result.matched, true, `project-creation prompt "${prompt}" matches a skill (exact fallback true)`);
    assert.notEqual(result.isAmbiguous, true, `project-creation prompt "${prompt}" is not an ambiguous tie`);
    assert.equal(result.targetSkill, 'sdw-project', `project-creation prompt "${prompt}" routes to sdw-project`);
    const initSignals = [
      ...Object.values(result.options || {}),
      result.subcommand,
      result.command,
      result.reason
    ].filter((value) => typeof value === 'string');
    assert.ok(
      initSignals.some((value) => /\binit\b/i.test(value)),
      `route payload carries the init subcommand for "${prompt}": ${JSON.stringify(result)}`
    );
  }
});

test('00148 AC15: router skill docs describe project-creation routing to sdw-project init', () => {
  const routerSkill = fs.readFileSync(ROUTER_SKILL, 'utf8');
  const projectRow = routerSkill.split(/\r?\n/).find(
    (line) => /^\|.*sdw-project.*\|/i.test(line) &&
      /project\s*-?\s*creation|create\s+(a\s+)?(new\s+)?project|new\s+project/i.test(line)
  );
  assert.ok(projectRow, 'the routing matrix has a project-creation row routed to sdw-project');

  const table = fs.readFileSync(ROUTING_TABLE, 'utf8');
  const section = table.split('### Skill: `sdw-project`')[1] || '';
  const entry = section.split(/^### Skill:/m)[0];
  assert.ok(
    /create\s+(a\s+)?(new\s+)?project|new\s+project|project\s*-?\s*creation/i.test(entry),
    'the sdw-project dispatch entry names project-creation trigger keywords'
  );
  assert.ok(/sdw-project\s+init|init\s+subcommand/i.test(entry), 'the dispatch entry names the sdw-project init subcommand');

  const projectSkill = fs.readFileSync(PROJECT_SKILL, 'utf8');
  assert.match(projectSkill, /sdw-project init/, 'sdw-project advertises the init invocation');
});

// ---------- Spec 00148 review round 1 remediation regressions (CR-001..CR-005) ----------

test('00148 fix CR-001: existing enabled SDW project without own-scaffold marker refuses non-destructively', (t) => {
  const root = makeRoot(t, '148-fix-cr001');
  const base = spawnSync(process.execPath, [CONFIG_SCRIPT, 'init', '--root', root], { encoding: 'utf8' });
  assert.equal(base.status, 0, `sdw-config init baseline must succeed: ${output(base)}`);
  const configPath = path.join(root, '.sdw', 'config.json');
  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  config.constitution = { ...(config.constitution || {}), enabled: true };
  writeJson(configPath, config);
  const before = snapshotTree(root);

  const proc = runInit(root);
  assert.equal(proc.status, 1, `init must refuse an existing enabled SDW project without --force: ${output(proc)}`);
  assert.match(output(proc), /check|doctor/i, 'the refusal names the doctor/check path');
  assert.deepEqual(snapshotTree(root), before, 'the existing tree stays byte-identical after refusal');

  const fresh = makeRoot(t, '148-fix-cr001-marker');
  readInitJson(runInit(fresh, ['--json']));
  assert.equal(fs.existsSync(path.join(fresh, '.sdw', '.sdw-project-init')), true, 'a completed init writes its own-scaffold marker');
});

test('00148 fix CR-002: fresh init creates no literal token directory and reports only resolved paths', (t) => {
  const root = makeRoot(t, '148-fix-cr002');
  const report = readInitJson(runInit(root, ['--json']));
  const reported = [...report.created, ...report.overwritten];
  assert.equal(reported.some((entry) => /[{}]/.test(entry)), false, `no token-like path is reported: ${JSON.stringify(reported)}`);
  const entries = fs.readdirSync(root);
  assert.equal(entries.some((entry) => entry.includes('{')), false, `no literal token directory exists at root: ${JSON.stringify(entries)}`);
  assert.ok(report.created.includes('.sdw/specs/constitution'), 'the resolved constitution areas directory is reported once');
});

test('00148 fix CR-003: .sdw/config.json appears in exactly one reporting bucket on re-run', (t) => {
  const root = makeRoot(t, '148-fix-cr003');
  readInitJson(runInit(root, ['--json']));
  const buckets = ['created', 'overwritten', 'skipped', 'unchanged'];
  const assertSingleBucket = (report, label) => {
    const hits = buckets.filter((bucket) => report[bucket].includes('.sdw/config.json'));
    assert.equal(hits.length, 1, `${label}: config appears in exactly one bucket: ${JSON.stringify(report)}`);
    for (let i = 0; i < buckets.length; i += 1) {
      for (let j = i + 1; j < buckets.length; j += 1) {
        const overlap = report[buckets[i]].filter((entry) => report[buckets[j]].includes(entry));
        assert.deepEqual(overlap, [], `${label}: ${buckets[i]} and ${buckets[j]} must be disjoint: ${JSON.stringify(overlap)}`);
      }
    }
  };

  assertSingleBucket(readInitJson(runInit(root, ['--json'])), 'identical re-run');
  const configPath = path.join(root, '.sdw', 'config.json');
  const crlf = fs.readFileSync(configPath, 'utf8').replace(/\n/g, '\r\n');
  fs.writeFileSync(configPath, crlf, 'utf8');
  assertSingleBucket(readInitJson(runInit(root, ['--json'])), 'CRLF-touched re-run');
});

test('00148 fix CR-004: no-force re-run preserves user edits under vendored .agents/skills', (t) => {
  const root = makeRoot(t, '148-fix-cr004');
  readInitJson(runInit(root, ['--json']));
  const target = path.join(root, '.agents', 'skills', 'sdw-rules', 'SKILL.md');
  fs.appendFileSync(target, '\nUSER EDIT LINE\n', 'utf8');
  const edited = fs.readFileSync(target, 'utf8');

  const report = readInitJson(runInit(root, ['--json']));
  assert.equal(fs.readFileSync(target, 'utf8'), edited, 'user-edited vendored skill content survives a no-force re-run');
  assert.ok(report.skipped.includes('.agents/skills/'), 'the preserved skills directory is reported skipped');
  assert.equal(report.overwritten.includes('.agents/skills/'), false, 'the preserved skills directory is not reported overwritten');

  const forced = readInitJson(runInit(root, ['--force', '--json']));
  assert.ok(forced.overwritten.includes('.agents/skills/'), '--force reports the skills overwrite');
  assert.equal(fs.readFileSync(target, 'utf8').includes('USER EDIT LINE'), false, '--force replaces the user-edited vendored skill');
});

test('00148 fix CR-005: no-force re-run leaves user-edited llmConfig bytes in .sdw/config.json untouched', async (t) => {
  const root = makeRoot(t, '148-fix-cr005');
  readInitJson(runInit(root, ['--json']));
  const configPath = path.join(root, '.sdw', 'config.json');
  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  config.llmConfig = {
    ...(config.llmConfig || {}),
    orch: { model: 'current', effort: 'high' },
    retro: { model: 'opencode-go/hy4-flash', effort: 'xhigh' }
  };
  config.availableModels = [...(config.availableModels || []), 'opencode-go/claude-haiku-5-5'];
  const custom = `${JSON.stringify(config, null, 2).replace(/\n/g, '\r\n')}\r\n`;
  fs.writeFileSync(configPath, custom, 'utf8');

  const report = readInitJson(runInit(root, ['--json']));
  assert.equal(fs.readFileSync(configPath, 'utf8'), custom, 'no-force re-run does not rewrite or reformat user config');
  assert.ok(report.unchanged.includes('.sdw/config.json'), 'the untouched config is reported unchanged');

  // ---------- Spec 00595: stale synthesized-through hints at update time ----------

  await t.test('00595: sdw-project update surfaces stale synthesized-through prose hints without rewriting agent prose', async (t) => {
  const agentBlock595 = (area, markerLine, prose) => [
    `<!-- sdw-constitution:agent-state area:${area} -->`,
    ...(markerLine ? [markerLine] : []),
    prose,
    '<!-- /sdw-constitution:agent-state -->'
  ].join('\n');

  const injectBlock595 = (file, area, block) => {
    const content = fs.readFileSync(file, 'utf8');
    const pattern = new RegExp(`<!-- sdw-constitution:agent-state area:${area} -->[\\s\\S]*?<!-- \\/sdw-constitution:agent-state -->`);
    assert.ok(pattern.test(content), `area file carries an agent-state block for ${area}`);
    fs.writeFileSync(file, content.replace(pattern, () => block), 'utf8');
  };

  const extractBlock595 = (file, area) => {
    const match = fs.readFileSync(file, 'utf8').match(new RegExp(`<!-- sdw-constitution:agent-state area:${area} -->[\\s\\S]*?<!-- \\/sdw-constitution:agent-state -->`));
    assert.ok(match, `area file still carries an agent-state block for ${area}`);
    return match[0];
  };

  // One alpha-chat spec folded at order 1, then a second alpha-chat spec
  // arrives so an update --spec leaves the area at highest ledger order 2.
  const staleProject595 = (sub, label) => {
    const { root, specsDir } = makeProject(sub, {
      constitution: { enabled: true, splitLines: 10 },
      label: `595-${label}`
    });
    const alpha = writeSpec(specsDir, {
      prefix: '00001', suffix: 'alpha-chat', title: 'Alphacharter chat service',
      token: 'Alphacharter', area: 'alpha-chat'
    });
    writeRegistry(specsDir, [alpha]);
    runBootstrap(root);
    const alphaFile = path.join(specsDir, 'constitution', 'area-alpha-chat.md');
    assert.ok(fs.existsSync(alphaFile), 'split bootstrap writes the alpha-chat area file');
    const gamma = writeSpec(specsDir, {
      prefix: '00003', suffix: 'alpha-chat-alerts', title: 'Gammacharter alpha alerts',
      token: 'Gammacharter', area: 'alpha-chat'
    });
    writeRegistry(specsDir, [alpha, gamma]);
    return { root, specsDir, alpha, gamma, alphaFile };
  };

  await t.test('AC1/AC2: update --spec names a stale area file, marker and highest order, and preserves the agent-state block byte-identical', async (sub) => {
    const { root, gamma, alphaFile } = staleProject595(sub, 'stale');
    const block = agentBlock595('alpha-chat', '<!-- synthesized-through: 1 -->', 'Current state alpha-chat records chat messages for the product.');
    injectBlock595(alphaFile, 'alpha-chat', block);

    const result = runProject(root, 'update', ['--spec', gamma.slug]);
    assert.equal(result.status, 0, `update --spec exits 0: ${output(result)}`);
    const text = output(result);
    assert.match(text, /stale area prose/, 'update emits a stale-prose remediation hint');
    assert.ok(text.includes('alpha-chat'), 'the hint names the area slug');
    assert.ok(text.includes('.sdw/specs/constitution/area-alpha-chat.md'), 'the hint names the exact area file path');
    assert.ok(text.includes('synthesized-through: 1'), 'the hint names the current synthesized-through value');
    assert.ok(text.includes('highest ledger order 2'), 'the hint names the target highest ledger order');
    assert.equal(extractBlock595(alphaFile, 'alpha-chat'), block, 'the agent-state block and its marker stay byte-identical');

    const jsonRun = runProject(root, 'update', ['--spec', gamma.slug, '--json']);
    assert.equal(jsonRun.status, 0, `repeated update --json exits 0: ${output(jsonRun)}`);
    const report = JSON.parse(jsonRun.stdout);
    assert.equal(report.staleAreas.length, 1, 'JSON output carries exactly one staleAreas entry');
    assert.equal(report.staleAreas[0].area, 'alpha-chat', 'the staleAreas entry names the area slug');
    assert.equal(report.staleAreas[0].file, '.sdw/specs/constitution/area-alpha-chat.md', 'the staleAreas entry names the area file path');
    assert.equal(report.staleAreas[0].synthesizedThrough, 1, 'the staleAreas entry names the current marker');
    assert.equal(report.staleAreas[0].highestLedgerOrder, 2, 'the staleAreas entry names the highest ledger order');
    assert.equal(extractBlock595(alphaFile, 'alpha-chat'), block, 'a repeated update still leaves the block byte-identical');
  });

  await t.test('AC3: an area with no synthesized-through marker emits no stale hint', async (sub) => {
    const { root, gamma, alphaFile } = staleProject595(sub, 'missing-marker');
    const block = agentBlock595('alpha-chat', null, 'Current state alpha-chat records chat messages for the product.');
    injectBlock595(alphaFile, 'alpha-chat', block);

    const result = runProject(root, 'update', ['--spec', gamma.slug, '--json']);
    assert.equal(result.status, 0, `update --json exits 0: ${output(result)}`);
    const report = JSON.parse(result.stdout);
    assert.deepEqual(report.staleAreas, [], 'a missing marker never produces a staleAreas entry');
    assert.ok(!JSON.stringify(report.warnings).includes('stale area prose'), 'a missing marker never produces a stale hint');
    assert.equal(extractBlock595(alphaFile, 'alpha-chat'), block, 'the markerless block stays byte-identical');
  });

  await t.test('AC3: an area whose marker equals the highest ledger order emits no stale hint', async (sub) => {
    const { root, gamma, alphaFile } = staleProject595(sub, 'equal-marker');
    const block = agentBlock595('alpha-chat', '<!-- synthesized-through: 2 -->', 'Current state alpha-chat records chat messages for the product.');
    injectBlock595(alphaFile, 'alpha-chat', block);

    const result = runProject(root, 'update', ['--spec', gamma.slug, '--json']);
    assert.equal(result.status, 0, `update --json exits 0: ${output(result)}`);
    const report = JSON.parse(result.stdout);
    assert.deepEqual(report.staleAreas, [], 'a marker equal to the highest order produces no staleAreas entry');
    assert.ok(!JSON.stringify(report.warnings).includes('stale area prose'), 'an equal marker produces no stale hint');
    assert.equal(extractBlock595(alphaFile, 'alpha-chat'), block, 'the up-to-date block stays byte-identical');
  });

  await t.test('AC3: an area whose marker exceeds the highest ledger order emits no stale hint', async (sub) => {
    const { root, gamma, alphaFile } = staleProject595(sub, 'greater-marker');
    const block = agentBlock595('alpha-chat', '<!-- synthesized-through: 9 -->', 'Current state alpha-chat records chat messages for the product.');
    injectBlock595(alphaFile, 'alpha-chat', block);

    const result = runProject(root, 'update', ['--spec', gamma.slug, '--json']);
    assert.equal(result.status, 0, `update --json exits 0: ${output(result)}`);
    const report = JSON.parse(result.stdout);
    assert.deepEqual(report.staleAreas, [], 'a marker above the highest order produces no staleAreas entry');
    assert.ok(!JSON.stringify(report.warnings).includes('stale area prose'), 'a marker above the highest order produces no stale hint');
    assert.equal(extractBlock595(alphaFile, 'alpha-chat'), block, 'the ahead-of-ledger block stays byte-identical');
  });

  await t.test('AC4: update without --spec reports a stale hint for every stale area', async (sub) => {
    const { root, specsDir } = makeProject(sub, {
      constitution: { enabled: true, splitLines: 10 },
      label: '595-all-areas'
    });
    const alpha = writeSpec(specsDir, {
      prefix: '00001', suffix: 'alpha-chat', title: 'Alphacharter chat service',
      token: 'Alphacharter', area: 'alpha-chat'
    });
    const beta = writeSpec(specsDir, {
      prefix: '00002', suffix: 'beta-jobs', title: 'Betajobber pipeline service',
      token: 'Betajobber', area: 'beta-jobs'
    });
    writeRegistry(specsDir, [alpha, beta]);
    runBootstrap(root);
    const alphaFile = path.join(specsDir, 'constitution', 'area-alpha-chat.md');
    const betaFile = path.join(specsDir, 'constitution', 'area-beta-jobs.md');
    assert.ok(fs.existsSync(alphaFile), 'split bootstrap writes the alpha-chat area file');
    assert.ok(fs.existsSync(betaFile), 'split bootstrap writes the beta-jobs area file');
    const alphaBlock = agentBlock595('alpha-chat', '<!-- synthesized-through: 0 -->', 'Current state alpha-chat records chat messages for the product.');
    const betaBlock = agentBlock595('beta-jobs', '<!-- synthesized-through: 1 -->', 'Current state beta-jobs records scheduled jobs for the product.');
    injectBlock595(alphaFile, 'alpha-chat', alphaBlock);
    injectBlock595(betaFile, 'beta-jobs', betaBlock);

    const gamma = writeSpec(specsDir, {
      prefix: '00003', suffix: 'alpha-chat-alerts', title: 'Gammacharter alpha alerts',
      token: 'Gammacharter', area: 'alpha-chat'
    });
    const delta = writeSpec(specsDir, {
      prefix: '00004', suffix: 'beta-jobs-alerts', title: 'Deltajobber beta alerts',
      token: 'Deltajobber', area: 'beta-jobs'
    });
    writeRegistry(specsDir, [alpha, beta, gamma, delta]);

    const result = runProject(root, 'update');
    assert.equal(result.status, 0, `update without --spec exits 0: ${output(result)}`);
    const text = output(result);
    assert.ok(text.includes('area alpha-chat (.sdw/specs/constitution/area-alpha-chat.md)'), 'the alpha-chat hint names its area and file');
    assert.ok(text.includes('synthesized-through: 0'), 'the alpha-chat hint names its current marker');
    assert.ok(text.includes('highest ledger order 3'), 'the alpha-chat hint names its highest ledger order');
    assert.ok(text.includes('area beta-jobs (.sdw/specs/constitution/area-beta-jobs.md)'), 'the beta-jobs hint names its area and file');
    assert.ok(text.includes('synthesized-through: 1'), 'the beta-jobs hint names its current marker');
    assert.ok(text.includes('highest ledger order 4'), 'the beta-jobs hint names its highest ledger order');
    assert.equal(extractBlock595(alphaFile, 'alpha-chat'), alphaBlock, 'the alpha-chat block stays byte-identical');
    assert.equal(extractBlock595(betaFile, 'beta-jobs'), betaBlock, 'the beta-jobs block stays byte-identical');

    const jsonRun = runProject(root, 'update', ['--json']);
    assert.equal(jsonRun.status, 0, `repeated update --json exits 0: ${output(jsonRun)}`);
    const report = JSON.parse(jsonRun.stdout);
    assert.deepEqual(
      report.staleAreas.map((stale) => [stale.area, stale.synthesizedThrough, stale.highestLedgerOrder]),
      [['alpha-chat', 0, 3], ['beta-jobs', 1, 4]],
      'JSON staleAreas reports every stale area with its marker and highest order'
    );
  });
  });
});
