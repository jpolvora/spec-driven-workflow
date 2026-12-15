'use strict';

// Spec 00134 (Task 2, AC4-AC5): reconstructive sections and stack distinction
// in the Product Constitution workflows.
// AC4: each constitution area and the project-level architecture content carry
// the reconstructive sections that apply (architecture/stack, business rules,
// features/behavior, data/state, interfaces, configuration, constraints,
// vocabulary), and `check` warns when a required section is missing or
// placeholder-only.
// AC5: architecture/stack content distinguishes binding observable contracts
// from the current replaceable stack choice, so reconstruction on an
// equivalent different stack remains possible.
// Tests drive skills/sdw-project/scripts/sdw_project.cjs as a black box
// against temporary projects; no production code is touched here.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const specIndex = require('../skills/sdw-spec/scripts/spec_index.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');
const PROJECT_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-project', 'scripts', 'sdw_project.cjs');

function makeRoot(t, label) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), `sdw-constitution-134-wf-${label}-`));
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

const AREA_CONFIGS = [
  {
    area: 'alpha-store',
    prefix: '00001',
    token: 'ALPHA',
    title: 'ALPHA alpha-store service',
    interfaceName: 'saveAlphaInterface',
    cli: 'sdw-alpha run --dry-run',
    cliFlag: '--dry-run',
    cliDriftFlag: '--drift',
    configKey: 'alpha.retentionDays',
    defaultValue: '30',
    exitCode: 17,
    storeTarget: 'src/alpha/store.cjs',
    binTarget: 'bin/sdw-alpha.cjs'
  },
  {
    area: 'beta-worker',
    prefix: '00002',
    token: 'BETA',
    title: 'BETA beta-worker service',
    interfaceName: 'runBetaJob',
    cli: 'sdw-beta run --once',
    cliFlag: '--once',
    cliDriftFlag: '--drift',
    configKey: 'beta.maxRetries',
    defaultValue: '3',
    exitCode: 21,
    storeTarget: 'src/beta/worker.cjs',
    binTarget: 'bin/sdw-beta.cjs'
  }
];

function richAreaBody(cfg) {
  return `## Summary

${cfg.token} store keeps ${cfg.area} records available to the product.

## Description

- Requirement REQ_${cfg.token}_ATOMIC: The system shall persist ${cfg.area} records atomically before acknowledging success.
- Requirement REQ_${cfg.token}_RETENTION: The system shall enforce the configured ${cfg.area} retention window.

## Acceptance Criteria

- AC1: The system shall save ${cfg.area} records with marker ${cfg.token}_AC_SAVE_ATOMIC before acknowledging success.
- AC2: Invariant: every stored ${cfg.area} key stays unique (${cfg.token}_INVARIANT_UNIQUE).
- AC3: If the ${cfg.area} payload is malformed, then the system shall reject it with ${cfg.token}_FAILURE_MALFORMED.

## Architecture & Stack

- Current stack choice: Node.js 22 with CommonJS \`.cjs\` modules; this stack is replaceable by an equivalent stack.
- Binding observable contract: CLI \`${cfg.cli}\` and exit code \`${cfg.exitCode}\` must stay observable.
- Binding observable contract: config key \`${cfg.configKey}\` and interface \`${cfg.interfaceName}\` must stay observable.
- Binding observable contract: file formats and module layout under \`${cfg.storeTarget}\` must stay observable.

## Business Rules

- Rule RULE_${cfg.token}_UNIQUE: every stored ${cfg.area} key stays unique and duplicate payloads are rejected before persistence.
- Invariant RULE_${cfg.token}_WINDOW: ${cfg.area} records older than the retention window are never returned.

## Features / Behavior

- Feature FEATURE_${cfg.token}_SAVE: saving a ${cfg.area} record validates then persists it atomically.
- Flow FEATURE_${cfg.token}_PRUNE: pruning removes expired ${cfg.area} records and reports the removed count.

## Data & State

- State DATA_${cfg.token}_RECORD: a ${cfg.area} record stores key, value and createdAt per account in the ${cfg.area} store.
- State DATA_${cfg.token}_INDEX: the ${cfg.area} index maps account ids to record keys.

## Interfaces

- Interface \`${cfg.interfaceName}\` persists one ${cfg.area} record.
- CLI \`${cfg.cli}\` checks ${cfg.area} readiness.
- Exit code \`${cfg.exitCode}\` reports ${cfg.area} drift.

## Configuration

- Config key \`${cfg.configKey}\` (default: \`${cfg.defaultValue}\`) configures the ${cfg.area} behavior.

## Constraints

- Constraint CONSTRAINT_${cfg.token}_STDLIB: uses the Node.js standard library only with no runtime dependencies.
- Constraint CONSTRAINT_${cfg.token}_ATOMIC: writes are atomic temp-file-plus-rename.

## Vocabulary

- Term VOCAB_${cfg.token}_RECORD: "${cfg.area} record" means one persisted per-account entry in the ${cfg.area} store.
- Term VOCAB_${cfg.token}_WINDOW: "${cfg.area} retention window" means the maximum age of a retrievable record.

## Target Files

- \`${cfg.storeTarget}\`
- \`${cfg.binTarget}\`
- \`package.json\`

## Notes

- Area: ${cfg.area}
`;
}

function writeAreaCode(root, cfg) {
  writeFile(path.join(root, cfg.storeTarget), `'use strict';

const DEFAULTS = { '${cfg.configKey}': ${Number(cfg.defaultValue)} };

function ${cfg.interfaceName}(record, config) {
  const value = config['${cfg.configKey}'] ?? DEFAULTS['${cfg.configKey}'];
  return { record, value };
}

module.exports = { ${cfg.interfaceName} };
`);
  writeFile(path.join(root, cfg.binTarget), `#!/usr/bin/env node
'use strict';

function main(argv) {
  if (argv.includes('${cfg.cliFlag}')) return 0;
  if (argv.includes('${cfg.cliDriftFlag}')) process.exit(${cfg.exitCode});
  return 0;
}

process.exitCode = main(process.argv.slice(2));
`);
}

function makeRichProject(t, { splitLines = 10, label = 'recon-wf', configs = AREA_CONFIGS } = {}) {
  const project = makeProject(t, { splitLines, label });
  writeJson(path.join(project.root, 'package.json'), {
    name: 'constitution-fixture',
    version: '1.0.0',
    engines: { node: '>=22' },
    dependencies: {}
  });
  for (const cfg of configs) writeAreaCode(project.root, cfg);
  const specs = configs.map((cfg) => writeSpec(project.specsDir, {
    prefix: cfg.prefix,
    suffix: cfg.area,
    title: cfg.title,
    body: richAreaBody(cfg)
  }));
  writeRegistry(project.specsDir, specs);
  return { ...project, specs, configs };
}

// ---------- markdown section helpers ----------

function getSections(content) {
  const lines = String(content || '').split(/\r?\n/);
  const sections = [];
  for (let i = 0; i < lines.length; i++) {
    const match = lines[i].match(/^(#{2,6})\s+(.*?)\s*$/);
    if (!match) continue;
    const level = match[1].length;
    let endLine = lines.length;
    for (let j = i + 1; j < lines.length; j++) {
      const nextHeading = lines[j].match(/^(#{1,6})\s+/);
      if (nextHeading && nextHeading[1].length <= level) {
        endLine = j;
        break;
      }
    }
    sections.push({
      level,
      heading: match[2],
      startLine: i,
      endLine,
      body: lines.slice(i + 1, endLine).join('\n').trim()
    });
  }
  return sections;
}

const CONCEPTS = [
  { key: 'architecture', label: 'architecture/stack', matches: (h) => /architecture/i.test(h) && !/area\s*—/i.test(h) },
  { key: 'businessRules', label: 'business rules', matches: (h) => /business\s+rules?/i.test(h) },
  { key: 'features', label: 'features/behavior', matches: (h) => !/delivered\s+features/i.test(h) && /features?|behaviou?r|capabilit/i.test(h) },
  { key: 'dataState', label: 'data/state', matches: (h) => /data\s*(?:&|\/|and)?\s*state|data\s+model|\bdata\b/i.test(h) },
  { key: 'interfaces', label: 'interfaces', matches: (h) => /interfaces?/i.test(h) },
  { key: 'configuration', label: 'configuration', matches: (h) => /configuration/i.test(h) },
  { key: 'constraints', label: 'constraints', matches: (h) => /constraints?/i.test(h) },
  { key: 'vocabulary', label: 'vocabulary', matches: (h) => /vocabular|glossary|terminology/i.test(h) }
];

const PLACEHOLDER_ONLY = /^(?:tbd|todo|placeholder|n\/a|none|to be documented|coming soon|[-—.]+)$/i;

function conceptSections(sections, concept) {
  return sections
    .filter((section) => concept.matches(section.heading))
    .sort((a, b) => a.level - b.level || a.startLine - b.startLine);
}

function findAreaSections(specsDir, areasDir, area, split) {
  if (split) {
    const areaFile = path.join(areasDir, `area-${area}.md`);
    assert.ok(fs.existsSync(areaFile), `split constitution ships the ${area} area subfile`);
    return { file: areaFile, content: fs.readFileSync(areaFile, 'utf8'), sections: getSections(fs.readFileSync(areaFile, 'utf8')) };
  }
  const routerFile = path.join(specsDir, 'constitution.md');
  assert.ok(fs.existsSync(routerFile), 'inline constitution ships the router');
  const routerContent = fs.readFileSync(routerFile, 'utf8');
  const inlineSection = getSections(routerContent).find((section) => section.heading === area);
  assert.ok(inlineSection, `inline router carries the ### ${area} area section`);
  const sections = getSections(inlineSection.body);
  return { file: routerFile, content: inlineSection.body, sections };
}

function hasAreaAncestor(lines, startLine, level, knownAreas) {
  let maxLevel = level;
  for (let i = startLine - 1; i >= 0; i--) {
    const match = lines[i].match(/^(#{1,6})\s+(.*?)\s*$/);
    if (!match) continue;
    const currentLevel = match[1].length;
    if (currentLevel < maxLevel) {
      if (knownAreas.includes(match[2].trim())) return true;
      maxLevel = currentLevel;
      if (currentLevel === 1) break;
    }
  }
  return false;
}

function collectFilesRecursive(dir, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collectFilesRecursive(full, acc);
    else if (entry.isFile()) acc.push(full);
  }
  return acc;
}

// Project-level architecture content: an architecture heading in the router
// outside inline area sections, or in any constitution markdown file that is
// not an area subfile and not an original specification.
function projectArchitectureSections(specsDir, knownAreas) {
  const routerFile = path.join(specsDir, 'constitution.md');
  const found = [];
  if (fs.existsSync(routerFile)) {
    const content = fs.readFileSync(routerFile, 'utf8');
    const lines = content.split(/\r?\n/);
    for (const section of getSections(content)) {
      if (section.level > 3) continue;
      if (!/architecture/i.test(section.heading) || /area\s*—/i.test(section.heading)) continue;
      if (hasAreaAncestor(lines, section.startLine, section.level, knownAreas)) continue;
      found.push({ file: routerFile, section });
    }
  }
  const areaFileNames = new Set(knownAreas.map((area) => `area-${area}.md`));
  for (const file of collectFilesRecursive(specsDir)) {
    if (!file.endsWith('.md')) continue;
    const base = path.basename(file);
    if (file === routerFile) continue;
    if (/^\d{5}-.*\.md$/.test(base) || base === 'index.specs.md') continue;
    if (areaFileNames.has(base)) continue;
    const content = fs.readFileSync(file, 'utf8');
    for (const section of getSections(content)) {
      if (!/architecture/i.test(section.heading) || /area\s*—/i.test(section.heading)) continue;
      found.push({ file, section });
    }
  }
  return found;
}

function removeSection(content, section) {
  const lines = content.split(/\r?\n/);
  const kept = [...lines.slice(0, section.startLine), ...lines.slice(section.endLine)];
  return kept.join('\n').replace(/\n{3,}/g, '\n\n');
}

function replaceSectionBody(content, section, newBody) {
  const lines = content.split(/\r?\n/);
  const before = lines.slice(0, section.startLine + 1);
  const after = lines.slice(section.endLine);
  return [...before, '', newBody, '', ...after].join('\n');
}

function warningSlice(text) {
  const match = String(text || '').match(/warn/i);
  return match ? String(text).slice(match.index) : '';
}

function expectedTokensFor(cfg) {
  return {
    architecture: /node(?:\.js)?|javascript|commonjs|\.cjs/i,
    businessRules: new RegExp(`RULE_${cfg.token}_`),
    features: new RegExp(`FEATURE_${cfg.token}_`),
    dataState: new RegExp(`DATA_${cfg.token}_`),
    interfaces: new RegExp(cfg.interfaceName),
    configuration: new RegExp(cfg.configKey.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
    constraints: new RegExp(`CONSTRAINT_${cfg.token}_`),
    vocabulary: new RegExp(`VOCAB_${cfg.token}_`)
  };
}

function assertAreaCarriesReconstructiveSections(area, sections, cfg) {
  const tokens = expectedTokensFor(cfg);
  for (const concept of CONCEPTS) {
    const matches = conceptSections(sections, concept);
    const section = matches[0];
    assert.ok(section, `area ${area} includes the ${concept.label} reconstructive section (found section headings: ${sections.map((s) => s.heading).join(', ')})`);
    const body = String(section.body || '').trim();
    assert.ok(body.length > 0, `area ${area} ${concept.label} section is not empty`);
    assert.ok(!PLACEHOLDER_ONLY.test(body), `area ${area} ${concept.label} section is not placeholder-only (saw "${body}")`);
    assert.match(body, tokens[concept.key], `area ${area} ${concept.label} section carries the folded current-state detail`);
  }
}

const STACK_RE = /node(?:\.js)?|javascript|commonjs|\.cjs/i;
const CONTRACT_RE = /interface|cli|command|config|exit code|file format|schema|protocol/i;
const BINDING_MARKER = /\bbinding\b|\bobservable\s+contracts?\b/i;
const REPLACEABLE_MARKER = /\breplaceable\b|\bsubstitut(?:e|able|ed|ion)\b|\bcurrent\s+stack(?:\s+choice)?\b|\bcurrent\s+(?:implementation\s+)?choice\b|\bcurrent\s+implementation\b|\bmay\s+be\s+replaced\b|\bequivalent\s+(?:different\s+)?stack\b/i;

function markerContextHas(body, markerRe, contentRe) {
  const lines = String(body || '').split(/\r?\n/);
  const isBoundary = (line) => /^#{1,6}\s+/.test(line.trim()) || BINDING_MARKER.test(line) || REPLACEABLE_MARKER.test(line);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!markerRe.test(line)) continue;
    if (contentRe.test(line)) return true;
    let chunk = line;
    for (let j = i + 1; j < lines.length; j++) {
      if (isBoundary(lines[j])) break;
      chunk += '\n' + lines[j];
      if (contentRe.test(chunk)) return true;
    }
    let back = '';
    for (let j = i - 1; j >= 0; j--) {
      if (isBoundary(lines[j])) break;
      back = lines[j] + '\n' + back;
      if (contentRe.test(back + '\n' + line)) return true;
    }
  }
  return false;
}

function assertArchitectureDistinguishesContractsFromReplaceableStack(text, label) {
  assert.ok(REPLACEABLE_MARKER.test(text), `${label} marks the current stack as a replaceable/current choice`);
  assert.ok(
    markerContextHas(text, REPLACEABLE_MARKER, STACK_RE),
    `${label} ties the current stack choice (language/runtime/modules) to the replaceable context`
  );
  assert.ok(
    markerContextHas(text, BINDING_MARKER, CONTRACT_RE),
    `${label} ties observable contracts (interface/CLI/config/exit code/format) to the binding context`
  );
}

// ---------- AC4: reconstructive sections in areas and project architecture ----------

test('AC4: bootstrap writes the applicable reconstructive sections into each split area subfile and the project-level architecture content', (t) => {
  const { root, specsDir, areasDir, configs } = makeRichProject(t, { label: 'ac4-split' });

  const result = runProject(root, 'bootstrap');
  assert.equal(result.status, 0, `bootstrap must exit 0: ${output(result)}`);

  for (const cfg of configs) {
    const { sections } = findAreaSections(specsDir, areasDir, cfg.area, true);
    assertAreaCarriesReconstructiveSections(cfg.area, sections, cfg);
  }

  const projectArchitecture = projectArchitectureSections(specsDir, configs.map((cfg) => cfg.area));
  assert.ok(projectArchitecture.length >= 1, 'the constitution bundle carries project-level architecture content outside area subfiles');
  const projectText = projectArchitecture.map((entry) => entry.section.body).join('\n');
  assert.ok(projectText.trim().length > 0, 'project-level architecture content is not empty');
  assert.match(projectText, STACK_RE, 'project-level architecture content records the current stack');
  assert.match(projectText, CONTRACT_RE, 'project-level architecture content records observable contracts');

  const check = runProject(root, 'check');
  assert.equal(check.status, 0, `enriched constitution passes check with no warnings: ${output(check)}`);
  assert.equal(warningSlice(output(check)), '', 'clean enriched constitution emits no missing/placeholder section warnings');
});

test('AC4 review: an area whose specs supply no architecture bullets still gets its Architecture & stack section', (t) => {
  const { root, specsDir, areasDir } = makeProject(t, { label: 'ac4-noarch' });
  const row = writeSpec(specsDir, {
    prefix: '00031',
    suffix: 'gamma-plain-record',
    title: 'GAMMA gamma-plain service',
    body: `## Summary

Gamma plain records persist.

## Description

- Requirement REQ_GAMMA_PLAIN: The system shall persist gamma records before acknowledging success.

## Acceptance Criteria

- AC1: The system shall save gamma records before acknowledging success.

## Notes

- Area: gamma-plain
`
  });
  writeRegistry(specsDir, [row]);

  const result = runProject(root, 'bootstrap');
  assert.equal(result.status, 0, `bootstrap must exit 0: ${output(result)}`);

  const { sections } = findAreaSections(specsDir, areasDir, 'gamma-plain', true);
  const architecture = sections.find((s) => /architecture/i.test(s.heading || ''));
  assert.ok(architecture, 'the area carries an Architecture & stack section even with no architecture bullets folded');
  assert.match(architecture.body, /replaceable/i, 'the synthesized architecture section distinguishes the replaceable stack choice');
});

test('AC4 review: check --strict passes for a minimal area after bootstrap (only applicable sections warn)', (t) => {
  const { root, specsDir } = makeProject(t, { label: 'ac4-strict-minimal' });
  const row = writeSpec(specsDir, {
    prefix: '00032',
    suffix: 'gamma-minimal-record',
    title: 'GAMMA gamma-minimal service',
    body: `## Summary

Gamma minimal records persist.

## Description

- Requirement REQ_GAMMA_MINIMAL: The system shall persist gamma minimal records before acknowledging success.

## Acceptance Criteria

- AC1: The system shall save gamma minimal records before acknowledging success.

## Notes

- Area: gamma-minimal
`
  });
  writeRegistry(specsDir, [row]);

  const bootstrap = runProject(root, 'bootstrap');
  assert.equal(bootstrap.status, 0, `bootstrap must exit 0: ${output(bootstrap)}`);

  const strict = runProject(root, 'check', ['--strict']);
  assert.equal(strict.status, 0, `check --strict passes after bootstrap for a minimal area: ${output(strict)}`);
  assert.equal(warningSlice(output(strict)), '', 'no inapplicable-section warnings are emitted');
});

test('AC4 review: dotted config keys and CLI/exit surfaces declared only inside AC bullets still emit Configuration and Interfaces sections', (t) => {
  const { root, specsDir, areasDir } = makeProject(t, { label: 'ac4-cues' });
  writeFile(path.join(root, 'package.json'), JSON.stringify({ name: 'gamma-fixture', version: '1.0.0', engines: { node: '>=22' } }, null, 2) + '\n');
  writeFile(path.join(root, 'src', 'gamma', 'store.cjs'), `'use strict';

const DEFAULTS = { 'gamma.retentionDays': 9 };

function saveGammaInterface(record, config) {
  const retentionDays = config['gamma.retentionDays'] ?? DEFAULTS['gamma.retentionDays'];
  return { record, retentionDays };
}

module.exports = { saveGammaInterface };
`);
  writeFile(path.join(root, 'bin', 'sdw-gamma.cjs'), `#!/usr/bin/env node
'use strict';

function main(argv) {
  if (argv.includes('--check')) return 0;
  if (argv.includes('--drift')) process.exit(7);
  return 0;
}

process.exitCode = main(process.argv.slice(2));
`);
  const row = writeSpec(specsDir, {
    prefix: '00033',
    suffix: 'gamma-cue-record',
    title: 'GAMMA gamma-cue service',
    body: `## Summary

Gamma cue records persist with a configurable retention window.

## Description

- Requirement REQ_GAMMA_CUE: The system shall persist gamma cue records.

## Acceptance Criteria

- AC1: The system shall read config key gamma.retentionDays when saving gamma cue records.
- AC2: When the gamma store is unavailable, the system shall fail with exit code \`7\`.
- AC3: The system shall save gamma cue records before acknowledging success.

## Target Files

- \`src/gamma/store.cjs\`
- \`bin/sdw-gamma.cjs\`
- \`package.json\`

## Notes

- Area: gamma-cue
`
  });
  writeRegistry(specsDir, [row]);

  const bootstrap = runProject(root, 'bootstrap');
  assert.equal(bootstrap.status, 0, `bootstrap must exit 0: ${output(bootstrap)}`);

  const { sections } = findAreaSections(specsDir, areasDir, 'gamma-cue', true);
  const configuration = sections.find((s) => /configuration/i.test(s.heading || ''));
  assert.ok(configuration, 'Configuration section is emitted from the dotted-key AC cue');
  assert.match(configuration.body, /gamma\.retentionDays/, 'Configuration section carries the cued config key');
  const interfaces = sections.find((s) => /interfaces?/i.test(s.heading || ''));
  assert.ok(interfaces, 'Interfaces section is emitted from the exit-code AC cue');
  assert.match(interfaces.body, /exit code/, 'Interfaces section carries the cued exit-code surface');

  const strict = runProject(root, 'check', ['--strict']);
  assert.equal(strict.status, 0, `check --strict passes with cue-derived sections: ${output(strict)}`);
});

test('review: a spec with no Target Files heading folds cued surfaces as written and raises no discrepancy (absent evidence is not contradicted evidence)', (t) => {
  const { root, specsDir, areasDir } = makeProject(t, { label: 'cue-notargets' });
  const row = writeSpec(specsDir, {
    prefix: '00034',
    suffix: 'gamma-notarget-record',
    title: 'GAMMA gamma-cue service',
    body: `## Summary

Gamma cue records persist with a configurable retention window.

## Description

- Requirement REQ_GAMMA_NOTARGET: The system shall persist gamma cue records.

## Acceptance Criteria

- AC1: The system shall read config key gamma.retentionDays when saving gamma cue records.
- AC2: When the gamma store is unavailable, the system shall fail with exit code \`7\`.
- AC3: The system shall save gamma cue records before acknowledging success.

## Notes

- Area: gamma-cue
`
  });
  writeRegistry(specsDir, [row]);

  const bootstrap = runProject(root, 'bootstrap');
  assert.equal(bootstrap.status, 0, `bootstrap must exit 0: ${output(bootstrap)}`);

  const { sections } = findAreaSections(specsDir, areasDir, 'gamma-cue', true);
  const configuration = sections.find((s) => /configuration/i.test(s.heading || ''));
  assert.ok(configuration, 'Configuration section is emitted for a target-less spec');
  assert.match(configuration.body, /gamma\.retentionDays/, 'cued config key folds without named targets');
  const interfaces = sections.find((s) => /interfaces?/i.test(s.heading || ''));
  assert.ok(interfaces, 'Interfaces section is emitted for a target-less spec');
  assert.match(interfaces.body, /exit code/, 'cued exit-code surface folds without named targets');

  const strict = runProject(root, 'check', ['--strict']);
  assert.equal(strict.status, 0, `check --strict passes for a target-less spec: ${output(strict)}`);
  assert.ok(!output(strict).includes('spec-vs-code discrepancy'), 'no false discrepancies are raised without named targets');
});

test('review: a cued surface contradicted by examined named targets is dropped from the fold and reported as a discrepancy', (t) => {
  const { root, specsDir, areasDir } = makeProject(t, { label: 'cue-contradicted' });
  writeFile(path.join(root, 'package.json'), JSON.stringify({ name: 'gamma-fixture', version: '1.0.0', engines: { node: '>=22' } }, null, 2) + '\n');
  writeFile(path.join(root, 'src', 'gamma', 'store.cjs'), `'use strict';

const DEFAULTS = { 'gamma.retentionDays': 9 };

function saveGammaInterface(record, config) {
  const retentionDays = config['gamma.retentionDays'] ?? DEFAULTS['gamma.retentionDays'];
  return { record, retentionDays };
}

module.exports = { saveGammaInterface };
`);
  const row = writeSpec(specsDir, {
    prefix: '00035',
    suffix: 'gamma-cued-missing',
    title: 'GAMMA gamma-cue service',
    body: `## Summary

Gamma cue records persist with a configurable retention window.

## Description

- Requirement REQ_GAMMA_CUED_MISSING: The system shall persist gamma cue records.

## Acceptance Criteria

- AC1: The system shall read config key \`gamma.missingKey\` when saving gamma cue records.
- AC2: The system shall save gamma cue records before acknowledging success.

## Target Files

- \`src/gamma/store.cjs\`
- \`package.json\`

## Notes

- Area: gamma-cue
`
  });
  writeRegistry(specsDir, [row]);

  const bootstrap = runProject(root, 'bootstrap');
  assert.equal(bootstrap.status, 0, `bootstrap must exit 0: ${output(bootstrap)}`);

  const { sections } = findAreaSections(specsDir, areasDir, 'gamma-cue', true);
  const configuration = sections.find((s) => /configuration/i.test(s.heading || ''));
  assert.ok(!configuration || !/gamma\.missingKey/.test(configuration.body), 'the contradicted cued key is not folded');

  const check = runProject(root, 'check');
  assert.equal(check.status, 1, `check fails on the contradicted cued surface: ${output(check)}`);
  assert.match(output(check), /spec-vs-code discrepancy: config key gamma\.missingKey/, 'the contradicted cued surface is reported');
});

test('review: declared config/interface derivation skips filename tokens and keys prose bullets on their full text', (t) => {
  const { root, specsDir, areasDir } = makeProject(t, { label: 'declared-derivation' });
  writeFile(path.join(root, 'package.json'), JSON.stringify({ name: 'delta-fixture', version: '1.0.0', engines: { node: '>=22' } }, null, 2) + '\n');
  writeFile(path.join(root, 'src', 'delta', 'store.cjs'), `'use strict';

// Retry budget is set by the --backoff flag; see saveDeltaRecord.
const DEFAULTS = { 'delta.retentionDays': 30 };

function saveDeltaRecord(record, config) {
  const retentionDays = config['delta.retentionDays'] ?? DEFAULTS['delta.retentionDays'];
  return { record, retentionDays };
}

function loadDeltaRecord(id) {
  return { id };
}

module.exports = { saveDeltaRecord, loadDeltaRecord };
`);
  const row = writeSpec(specsDir, {
    prefix: '00036',
    suffix: 'delta-declared-surfaces',
    title: 'DELTA delta declared surfaces',
    body: `## Summary

Delta declared surfaces persist records.

## Description

- Requirement REQ_DELTA_DECLARED: The system shall persist delta records.

## Configuration

- Config key delta.retentionDays (default: \`30\`) in \`config.json\` sets the retention window.

## Interfaces

- \`src/delta/store.cjs\` exposes \`saveDeltaRecord\` for persistence.
- \`src/delta/store.cjs\` exposes \`loadDeltaRecord\` for retrieval.
- The system shall retry with --backoff when the delta store is busy.
- The system shall acknowledge success only after the delta record is durable.

## Target Files

- \`src/delta/store.cjs\`
- \`package.json\`

## Notes

- Area: delta-store
`
  });
  writeRegistry(specsDir, [row]);

  const bootstrap = runProject(root, 'bootstrap');
  assert.equal(bootstrap.status, 0, `bootstrap must exit 0: ${output(bootstrap)}`);

  const { sections } = findAreaSections(specsDir, areasDir, 'delta-store', true);
  const configuration = sections.find((s) => /configuration/i.test(s.heading || ''));
  assert.ok(configuration, 'Configuration section is emitted');
  assert.match(configuration.body, /delta\.retentionDays/, 'the real dotted key wins over the config.json filename token');
  const interfaces = sections.find((s) => /interfaces?/i.test(s.heading || ''));
  assert.ok(interfaces, 'Interfaces section is emitted');
  assert.match(interfaces.body, /saveDeltaRecord/, 'first filename-led interface bullet folds under its real name');
  assert.match(interfaces.body, /loadDeltaRecord/, 'second filename-led interface bullet is not collapsed into the first');
  assert.match(interfaces.body, /--backoff/, 'a flag bullet without the word cli keys on the flag');
  assert.match(interfaces.body, /durable/, 'a tokenless prose interface bullet folds as declared and is not collapsed by first word');

  const check = runProject(root, 'check');
  assert.equal(check.status, 0, `check passes with correctly derived surfaces: ${output(check)}`);
});

test('review: file-like-only interface bullets and tokenless config bullets fold as declared prose', (t) => {
  const { root, specsDir, areasDir } = makeProject(t, { label: 'tokenless-surfaces' });
  writeFile(path.join(root, 'package.json'), JSON.stringify({ name: 'delta-fixture', version: '1.0.0', engines: { node: '>=22' } }, null, 2) + '\n');
  writeFile(path.join(root, 'src', 'delta', 'store.cjs'), `'use strict';

function saveDeltaRecord(record) {
  return { record };
}

function loadDeltaRecord(id) {
  return { id };
}

module.exports = { saveDeltaRecord, loadDeltaRecord };
`);
  const row = writeSpec(specsDir, {
    prefix: '00037',
    suffix: 'delta-tokenless-surfaces',
    title: 'DELTA delta tokenless surfaces',
    body: `## Summary

Delta tokenless surfaces persist records.

## Description

- Requirement REQ_DELTA_TOKENLESS: The system shall persist delta records.

## Configuration

- The retention window is governed by the delta policy settings described in the handbook.

## Interfaces

- \`src/delta/store.cjs\` exposes saveDeltaRecord for persistence.
- \`src/delta/store.cjs\` exposes loadDeltaRecord for retrieval.

## Target Files

- \`src/delta/store.cjs\`
- \`package.json\`

## Notes

- Area: delta-store
`
  });
  writeRegistry(specsDir, [row]);

  const bootstrap = runProject(root, 'bootstrap');
  assert.equal(bootstrap.status, 0, `bootstrap must exit 0: ${output(bootstrap)}`);

  const { sections } = findAreaSections(specsDir, areasDir, 'delta-store', true);
  const configuration = sections.find((s) => /configuration/i.test(s.heading || ''));
  assert.ok(configuration, 'Configuration section is emitted');
  assert.match(configuration.body, /handbook/, 'the tokenless prose config bullet folds as written');
  const interfaces = sections.find((s) => /interfaces?/i.test(s.heading || ''));
  assert.ok(interfaces, 'Interfaces section is emitted');
  assert.match(interfaces.body, /saveDeltaRecord/, 'first file-like-only interface bullet is not collapsed by filename key');
  assert.match(interfaces.body, /loadDeltaRecord/, 'second file-like-only interface bullet folds distinctly');

  const check = runProject(root, 'check');
  assert.equal(check.status, 0, `check passes without full-sentence or filename discrepancies: ${output(check)}`);
});

test('review: CLI interfaces key on their command token and multi-code bullets on their full text', (t) => {
  const { root, specsDir, areasDir } = makeProject(t, { label: 'command-interfaces' });
  writeFile(path.join(root, 'package.json'), JSON.stringify({ name: 'delta-fixture', version: '1.0.0', engines: { node: '>=22' } }, null, 2) + '\n');
  writeFile(path.join(root, 'src', 'delta', 'store.cjs'), `'use strict';

// The sdw-delta CLI accepts --check before saving records.
const summaryCodes = [3, 5];

function saveDeltaRecord(record) {
  if (record === null) process.exit(7);
  if (record === 'corrupt') process.exit(9);
  return { record, summaryCodes };
}

module.exports = { saveDeltaRecord };
`);
  const row = writeSpec(specsDir, {
    prefix: '00038',
    suffix: 'delta-command-interfaces',
    title: 'DELTA delta command interfaces',
    body: `## Summary

Delta command interfaces persist records.

## Description

- Requirement REQ_DELTA_COMMAND: The system shall persist delta records.

## Interfaces

- CLI \`sdw-delta run --check\` validates delta records before saving.
- CLI \`sdw-omega run --check\` validates omega records before saving.
- The delta store shall fail with exit code \`7\` when locked and exit code \`9\` when corrupt.
- The delta store shall report exit codes 3 and 5 in its summary.

## Target Files

- \`src/delta/store.cjs\`
- \`package.json\`

## Notes

- Area: delta-store
`
  });
  writeRegistry(specsDir, [row]);

  const bootstrap = runProject(root, 'bootstrap');
  assert.equal(bootstrap.status, 0, `bootstrap must exit 0: ${output(bootstrap)}`);

  const { sections } = findAreaSections(specsDir, areasDir, 'delta-store', true);
  const interfaces = sections.find((s) => /interfaces?/i.test(s.heading || ''));
  assert.ok(interfaces, 'Interfaces section is emitted');
  assert.match(interfaces.body, /sdw-delta run --check/, 'the first command sharing --check is not replaced by the second');
  assert.match(interfaces.body, /sdw-omega run --check/, 'the second command sharing --check folds under its own command key');
  assert.match(interfaces.body, /when locked/, 'the multi-code bullet folds on its full text');
  assert.match(interfaces.body, /when corrupt/, 'the multi-code bullet keeps its second code surface');
  assert.match(interfaces.body, /exit codes 3 and 5/, 'a code list after one exit-codes phrase captures every number');

  const check = runProject(root, 'check');
  assert.equal(check.status, 0, `check passes with command-keyed interfaces: ${output(check)}`);
});

test('review: a multi-code bullet with a missing secondary code folds out and reports a discrepancy', (t) => {
  const { root, specsDir, areasDir } = makeProject(t, { label: 'exit-missing-code' });
  writeFile(path.join(root, 'package.json'), JSON.stringify({ name: 'delta-fixture', version: '1.0.0', engines: { node: '>=22' } }, null, 2) + '\n');
  writeFile(path.join(root, 'src', 'delta', 'store.cjs'), `'use strict';

function saveDeltaRecord(record) {
  if (record === null) process.exit(7);
  return { record };
}

module.exports = { saveDeltaRecord };
`);
  const row = writeSpec(specsDir, {
    prefix: '00039',
    suffix: 'delta-exit-missing',
    title: 'DELTA delta exit missing',
    body: `## Summary

Delta exit surfaces persist records.

## Description

- Requirement REQ_DELTA_EXIT: The system shall persist delta records.

## Interfaces

- The delta store shall fail with exit code \`7\` when locked and exit code \`9\` when corrupt.

## Target Files

- \`src/delta/store.cjs\`
- \`package.json\`

## Notes

- Area: delta-store
`
  });
  writeRegistry(specsDir, [row]);

  const bootstrap = runProject(root, 'bootstrap');
  assert.equal(bootstrap.status, 0, `bootstrap must exit 0: ${output(bootstrap)}`);

  const { sections } = findAreaSections(specsDir, areasDir, 'delta-store', true);
  const interfaces = sections.find((s) => /interfaces?/i.test(s.heading || ''));
  assert.ok(!interfaces || !/when corrupt/.test(interfaces.body), 'the bullet naming a missing code is not folded on the strength of the present code');

  const check = runProject(root, 'check');
  assert.equal(check.status, 1, `check fails on the missing secondary exit code: ${output(check)}`);
  assert.match(output(check), /spec-vs-code discrepancy: interface 7, 9/, 'every named exit code is cross-checked, not just the first');
});

test('AC4: inline (unsplit) mode carries the reconstructive sections in each inline area section and the project-level architecture content', (t) => {
  const { root, specsDir, areasDir, configs } = makeRichProject(t, { splitLines: 100000, label: 'ac4-inline' });

  const result = runProject(root, 'bootstrap');
  assert.equal(result.status, 0, `inline bootstrap must exit 0: ${output(result)}`);
  assert.equal(listAreaFiles(areasDir).length, 0, 'inline mode writes no area subfiles');

  const router = fs.readFileSync(path.join(specsDir, 'constitution.md'), 'utf8');
  for (const cfg of configs) {
    assert.ok(router.includes(`### ${cfg.area}`), `inline router carries the ### ${cfg.area} section`);
    const { sections } = findAreaSections(specsDir, areasDir, cfg.area, false);
    assertAreaCarriesReconstructiveSections(cfg.area, sections, cfg);
  }

  const projectArchitecture = projectArchitectureSections(specsDir, configs.map((cfg) => cfg.area));
  assert.ok(projectArchitecture.length >= 1, 'inline mode carries project-level architecture content');
  assert.match(projectArchitecture.map((entry) => entry.section.body).join('\n'), STACK_RE, 'inline project architecture records the current stack');

  const check = runProject(root, 'check');
  assert.equal(check.status, 0, `inline enriched constitution passes check: ${output(check)}`);
});

test('AC4: check warns (without failing default check) when an area reconstructive section is missing or placeholder-only', (t) => {
  const { root, specsDir, areasDir, configs } = makeRichProject(t, { label: 'ac4-warn-area' });
  const bootstrap = runProject(root, 'bootstrap');
  assert.equal(bootstrap.status, 0, `bootstrap exits 0: ${output(bootstrap)}`);

  const area = configs[0].area;
  const areaFile = path.join(areasDir, `area-${area}.md`);
  let content = fs.readFileSync(areaFile, 'utf8');
  let sections = getSections(content);
  const businessRules = conceptSections(sections, CONCEPTS.find((c) => c.key === 'businessRules'))[0];
  const features = conceptSections(sections, CONCEPTS.find((c) => c.key === 'features'))[0];
  assert.ok(businessRules, 'fixture area initially has a business rules section');
  assert.ok(features, 'fixture area initially has a features/behavior section');
  content = removeSection(content, businessRules);
  sections = getSections(content);
  let nextFeatures = conceptSections(sections, CONCEPTS.find((c) => c.key === 'features'))[0];
  content = replaceSectionBody(content, nextFeatures, 'TBD');
  fs.writeFileSync(areaFile, content, 'utf8');

  const check = runProject(root, 'check');
  assert.equal(check.status, 0, `default check reports missing sections as warnings without failing: ${output(check)}`);
  const warnings = warningSlice(output(check));
  assert.ok(warnings.length > 0, `check emits a warning for missing/placeholder reconstructive sections: ${output(check)}`);
  assert.ok(warnings.includes(area), `the warning names the affected area ${area}`);
  assert.match(warnings, /business\s+rules?/i, 'the warning names the missing business rules section');
  assert.match(warnings, /features?|behaviou?r/i, 'the warning names the placeholder-only features/behavior section');
  assert.match(warnings, /missing/i, 'the warning distinguishes a missing section');
  assert.match(warnings, /placeholder/i, 'the warning distinguishes a placeholder-only section');
});

test('AC4: check warns when the project-level architecture content is placeholder-only', (t) => {
  const { root, specsDir, configs } = makeRichProject(t, { label: 'ac4-warn-project' });
  const bootstrap = runProject(root, 'bootstrap');
  assert.equal(bootstrap.status, 0, `bootstrap exits 0: ${output(bootstrap)}`);

  const knownAreas = configs.map((cfg) => cfg.area);
  const candidates = projectArchitectureSections(specsDir, knownAreas)
    .filter((entry) => entry.section.body.trim().length > 0)
    .sort((a, b) => b.section.level - a.section.level);
  assert.ok(candidates.length >= 1, 'project-level architecture content exists to mutate');
  const target = candidates[0];
  const mutated = replaceSectionBody(fs.readFileSync(target.file, 'utf8'), target.section, 'TBD');
  fs.writeFileSync(target.file, mutated, 'utf8');

  const check = runProject(root, 'check');
  assert.equal(check.status, 0, `default check warns without failing on placeholder project architecture: ${output(check)}`);
  const warnings = warningSlice(output(check));
  assert.ok(warnings.length > 0, `check emits a warning for placeholder project architecture: ${output(check)}`);
  assert.match(warnings, /architecture/i, 'the warning names the project-level architecture content');
  assert.match(warnings, /placeholder/i, 'the warning identifies the section as placeholder-only');
});

test('AC4 legacy data: a pre-00134 constitution without reconstructive sections stays readable, check warns, and update enriches it while preserving agent prose', (t) => {
  const { root, specsDir, areasDir } = makeProject(t, { splitLines: 10, label: 'ac4-legacy' });
  const cfg = AREA_CONFIGS[0];
  writeJson(path.join(root, 'package.json'), {
    name: 'constitution-fixture',
    version: '1.0.0',
    engines: { node: '>=22' },
    dependencies: {}
  });
  writeAreaCode(root, cfg);
  const spec = writeSpec(specsDir, {
    prefix: cfg.prefix,
    suffix: cfg.area,
    title: cfg.title,
    body: richAreaBody(cfg)
  });
  writeRegistry(specsDir, [spec]);

  writeFile(path.join(specsDir, 'constitution.md'), `# Product Constitution — fixture
<!-- sdw-constitution:managed -->
- Updated: 2026-01-01 · Specs folded: 1 · Areas: 1

## Project summary

Legacy summary prose.

## Areas

| Area | Summary | Specs | Details |
|---|---|---|---|
| ${cfg.area} | Legacy alpha summary. | 1 | [area-${cfg.area}.md](constitution/area-${cfg.area}.md) |

## Implemented specs

| Order | Prefix | Slug | Title | Area |
|---|---|---|---|---|
| 1 | ${cfg.prefix} | ${spec.slug} | ${cfg.title} | ${cfg.area} |
<!-- /sdw-constitution:managed -->
`);
  const agentBlock = [
    `<!-- sdw-constitution:agent-state area:${cfg.area} -->`,
    '<!-- synthesized-through: 1 -->',
    'LEGACY_AGENT_PROSE popup save button labeled ARMAZENAR; clicking submits.',
    '<!-- /sdw-constitution:agent-state -->'
  ].join('\n');
  const legacyAreaFile = path.join(areasDir, `area-${cfg.area}.md`);
  writeFile(legacyAreaFile, `# Area — ${cfg.area}
<!-- sdw-constitution:managed area:${cfg.area} -->
## Current state

${agentBlock}

## Delivered features

| Prefix | Feature |
|---|---|
| ${cfg.prefix} | ${cfg.title} |
<!-- /sdw-constitution:managed -->
`);

  const legacyCheck = runProject(root, 'check');
  assert.equal(legacyCheck.status, 0, `legacy constitution check warns without failing: ${output(legacyCheck)}`);
  const legacyWarnings = warningSlice(output(legacyCheck));
  assert.ok(legacyWarnings.includes(cfg.area), `legacy check warning names the area ${cfg.area}: ${output(legacyCheck)}`);
  assert.match(legacyWarnings, /missing/i, 'legacy check warns that reconstructive sections are missing');
  assert.match(legacyWarnings, /business\s+rules?|architecture|features?|data|interfaces|configuration|constraints|vocabulary/i, 'legacy warning names reconstructive sections');

  const update = runProject(root, 'update', ['--spec', spec.slug]);
  assert.equal(update.status, 0, `update enriches the legacy area: ${output(update)}`);
  const enriched = fs.readFileSync(legacyAreaFile, 'utf8');
  assert.ok(enriched.includes(agentBlock), 'update preserves the legacy agent-state block verbatim');
  assertAreaCarriesReconstructiveSections(cfg.area, getSections(enriched), cfg);
});

// ---------- AC5: binding contracts vs replaceable stack in architecture content ----------

test('AC5: area and project-level architecture/stack content distinguish binding observable contracts from the replaceable current stack choice', (t) => {
  const { root, specsDir, areasDir, configs } = makeRichProject(t, { label: 'ac5-split' });
  const bootstrap = runProject(root, 'bootstrap');
  assert.equal(bootstrap.status, 0, `bootstrap exits 0: ${output(bootstrap)}`);

  for (const cfg of configs) {
    const { sections } = findAreaSections(specsDir, areasDir, cfg.area, true);
    const architecture = conceptSections(sections, CONCEPTS.find((c) => c.key === 'architecture'))[0];
    assert.ok(architecture, `area ${cfg.area} carries an architecture/stack section`);
    assertArchitectureDistinguishesContractsFromReplaceableStack(architecture.body, `area ${cfg.area} architecture/stack content`);
  }

  const projectArchitecture = projectArchitectureSections(specsDir, configs.map((cfg) => cfg.area));
  assert.ok(projectArchitecture.length >= 1, 'project-level architecture content exists');
  for (const entry of projectArchitecture) {
    assertArchitectureDistinguishesContractsFromReplaceableStack(entry.section.body, `${path.basename(entry.file)} project architecture content`);
  }
});

test('AC5: inline mode architecture/stack content also distinguishes binding contracts from the replaceable stack choice', (t) => {
  const { root, specsDir, areasDir, configs } = makeRichProject(t, { splitLines: 100000, label: 'ac5-inline' });
  const bootstrap = runProject(root, 'bootstrap');
  assert.equal(bootstrap.status, 0, `inline bootstrap exits 0: ${output(bootstrap)}`);

  for (const cfg of configs) {
    const { sections } = findAreaSections(specsDir, areasDir, cfg.area, false);
    const architecture = conceptSections(sections, CONCEPTS.find((c) => c.key === 'architecture'))[0];
    assert.ok(architecture, `inline area ${cfg.area} carries an architecture/stack section`);
    assertArchitectureDistinguishesContractsFromReplaceableStack(architecture.body, `inline area ${cfg.area} architecture/stack content`);
  }
  const projectArchitecture = projectArchitectureSections(specsDir, configs.map((cfg) => cfg.area));
  assert.ok(projectArchitecture.length >= 1, 'inline project-level architecture content exists');
  for (const entry of projectArchitecture) {
    assertArchitectureDistinguishesContractsFromReplaceableStack(entry.section.body, `inline ${path.basename(entry.file)} project architecture content`);
  }
});

// ---------- Workflows & integration consumer / input rejection ----------

test('AC4 consumer integration: sdw-spec scanning treats the enriched constitution bundle as non-specification material', (t) => {
  const { root, specsDir } = makeRichProject(t, { label: 'ac4-consumer' });
  const bootstrap = runProject(root, 'bootstrap');
  assert.equal(bootstrap.status, 0, `bootstrap exits 0: ${output(bootstrap)}`);

  const found = specIndex.scanSpecsDir({ root });
  const slugs = found.map((entry) => entry.slug).sort();
  assert.deepEqual(slugs, ['00001-alpha-store', '00002-beta-worker'], 'sdw-spec scan discovers only the implemented specifications');
  for (const entry of found) {
    const file = String(entry.file || '');
    assert.ok(!/constitution\.md$|constitution\//.test(file), `sdw-spec scan does not treat ${file || entry.slug} as a specification`);
  }
  assert.ok(fs.existsSync(path.join(specsDir, 'constitution.md')), 'constitution router exists on disk while sdw-spec ignores it');
});

test('AC4 input rejection: a malformed --root option is rejected with a descriptive error and writes no constitution', (t) => {
  const { root, specsDir } = makeProject(t, { label: 'ac4-input' });
  const spec = writeSpec(specsDir, {
    prefix: AREA_CONFIGS[0].prefix,
    suffix: AREA_CONFIGS[0].area,
    title: AREA_CONFIGS[0].title,
    body: richAreaBody(AREA_CONFIGS[0])
  });
  writeRegistry(specsDir, [spec]);

  const result = runProject(root, 'check', ['--root=']);
  assert.equal(result.status, 1, `malformed --root= is rejected with exit 1: ${output(result)}`);
  assert.match(output(result), /--root|requires a value/i, 'the rejection describes the malformed --root option');
  assert.equal(fs.existsSync(path.join(specsDir, 'constitution.md')), false, 'a rejected malformed invocation writes no constitution router');
  assert.equal(listAreaFiles(path.join(specsDir, 'constitution')).length, 0, 'a rejected malformed invocation writes no area subfiles');
});
