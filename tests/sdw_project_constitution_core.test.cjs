'use strict';

// Spec 00089 (Task 1, core logic) AC1-AC8: product constitution configuration,
// disabled no-op, router/ledger structure, split behavior, update/bootstrap
// folding, and implemented-specs-only derivation. Tests drive the future
// skills/sdw-project/scripts/sdw_project.cjs CLI and sdw-config check as
// black boxes against temporary projects; no production code is touched here.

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

# Specification — ${title}

## Summary

${token} delivers its behavior through the ${area} subsystem.

## Description

The ${area} subsystem handles ${token} requests end to end.
${deep}
## Acceptance Criteria

- AC1: The system shall provide ${token} behavior in ${area}.

## Notes

- Area: ${area}
- Subsystem directory: ${area}/
`;
  fs.writeFileSync(path.join(specsDir, `${slug}.md`), body, 'utf8');
  return { prefix, slug, title, token, area, specDate, status: implemented ? 'completed' : 'pending' };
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
      return { order: Number(cells[1]), prefix: cells[2], slug: cells[3] };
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
  assert.ok(
    areaFiles.some((f) => fs.readFileSync(f, 'utf8').includes('FULLDEEPALPHA')),
    'the full deep content lives in an area subfile'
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
  const alphaFile = areaFilesBefore.find((f) => fs.readFileSync(f, 'utf8').includes(alpha.slug));
  const betaFile = areaFilesBefore.find((f) => fs.readFileSync(f, 'utf8').includes(beta.slug));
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
  assert.ok(alphaAfter.includes(gamma.slug), 'the alpha area records the newly folded spec');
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
