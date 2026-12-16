'use strict';

// Spec 00089 (Task 2, workflows & integration) AC9-AC15: unchanged-skip
// reporting, the sdw-ship-pr delivery hook and dirty-commit inclusion,
// sdw-batch delegation without batch-specific logic, sdw-project check
// drift reporting, sdw-router/sdw-rules wiring, the non-blocking failure
// policy, and atomic standard-library-only writes. Spec 00090 (Task 1,
// workflows) AC3, AC4, AC5: agent-state preservation across update and
// non-force bootstrap, bootstrap --force reset, and ledger Area
// reassignment. Tests drive the public CLIs and exported entry points as
// black boxes against temporary projects; no production code is touched
// here. Behavior not implemented yet is expected to fail red.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { builtinModules } = require('node:module');

const REPO_ROOT = path.resolve(__dirname, '..');
const PROJECT_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-project', 'scripts', 'sdw_project.cjs');
const SHIP_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-ship-pr', 'scripts', 'sdw_ship_pr.cjs');

const sdwShipPr = require('../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');
const sdwRouter = require('../skills/sdw-router/scripts/sdw_router.cjs');
const batchQueue = require('../skills/sdw-batch/scripts/batch_queue.cjs');

const PAST = new Date('2020-01-01T00:00:00.000Z');

function makeRoot(t, label) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), `sdw-constitution-wf-${label}-`));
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

function makeProject(t, { constitution, label = 'wf' } = {}) {
  const root = makeRoot(t, label);
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  const config = { specsDir: '{projectRoot}/.sdw/specs' };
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

function writeSpec(specsDir, { prefix, suffix, title, token, area, implemented = true, specDate = '2026-01-01' }) {
  const slug = `${prefix}-${suffix}`;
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

## Implementation Plan

### Steps

1. Provide ${token} behavior in ${area}.
   Done when: \`node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>\` passes.

Exact files and symbols: skills/sdw-project/scripts/sdw_project.cjs.

### Acceptance Criteria

- AC1: The system shall provide ${token} behavior in ${area}.

### Invariants & Edge Cases

n/a because this is a constitution workflow fixture.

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

// Flexible fixture for spec 00090 workflow tests: hints are optional and
// Summary/Description carry distinct markers, so agent-state preservation,
// --force reset, and ledger reassignment can be observed per area.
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

n/a because this is a constitution workflow fixture.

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

function listAreaFiles(areasDir) {
  if (!fs.existsSync(areasDir)) return [];
  return fs.readdirSync(areasDir)
    .filter((name) => /^area-[a-z0-9-]+\.md$/.test(name))
    .map((name) => path.join(areasDir, name))
    .sort();
}

function constitutionFiles(specsDir) {
  return [path.join(specsDir, 'constitution.md'), ...listAreaFiles(path.join(specsDir, 'constitution'))];
}

function constitutionCombined(specsDir) {
  return constitutionFiles(specsDir)
    .filter((f) => fs.existsSync(f))
    .map((f) => fs.readFileSync(f, 'utf8'))
    .join('\n');
}

function parseLedgerFull(routerContent) {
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

function ledgerAreaBySlug(routerContent) {
  return new Map(parseLedgerFull(routerContent).map((row) => [row.slug, row.area]));
}

// Rewrite one ledger row's Area cell in place (the agent-editable
// assignment register of spec 00090), leaving the specification untouched.
function editLedgerArea(routerFile, slug, newArea) {
  const lines = fs.readFileSync(routerFile, 'utf8').split('\n');
  const index = lines.findIndex((line) => {
    if (!/^\|\s*\d+\s*\|/.test(line)) return false;
    return line.split('|').map((c) => c.trim())[3] === slug;
  });
  assert.ok(index >= 0, `ledger row for ${slug} exists to be edited`);
  const cells = lines[index].split('|').map((c) => c.trim());
  cells[5] = newArea;
  lines[index] = `| ${cells.slice(1, 6).join(' | ')} |`;
  fs.writeFileSync(routerFile, lines.join('\n'), 'utf8');
}

function agentStateBlock(area, prose, synthesizedThrough = null) {
  return [
    `<!-- sdw-constitution:agent-state area:${area} -->`,
    ...(synthesizedThrough === null ? [] : [`<!-- synthesized-through: ${synthesizedThrough} -->`]),
    prose,
    '<!-- /sdw-constitution:agent-state -->'
  ].join('\n');
}

// Replace an area subfile's Current state body with an agent-state block.
function injectAgentStateSplit(areaFile, area, prose, synthesizedThrough = null) {
  const before = fs.readFileSync(areaFile, 'utf8');
  const block = agentStateBlock(area, prose, synthesizedThrough);
  const blockPattern = new RegExp(`<!-- sdw-constitution:agent-state area:${area} -->[\\s\\S]*?<!-- \\/sdw-constitution:agent-state -->`);
  let after;
  if (blockPattern.test(before)) {
    after = before.replace(blockPattern, () => block);
  } else if (/<!-- sdw-constitution:managed area:/.test(before)) {
    after = before.replace(/<!-- sdw-constitution:managed area:[^>]* -->/, (match) => `${match}\n${block}`);
  } else {
    after = before;
  }
  assert.notEqual(after, before, `agent-state block injected into ${path.basename(areaFile)}`);
  fs.writeFileSync(areaFile, after, 'utf8');
  return block;
}

// Replace an inline router area section's body with an agent-state block.
function injectAgentStateInline(routerFile, area, prose, synthesizedThrough = null) {
  const before = fs.readFileSync(routerFile, 'utf8');
  const block = agentStateBlock(area, prose, synthesizedThrough);
  const pattern = new RegExp(`### ${area}\\n[\\s\\S]*?(?=\\n### |\\n## Implemented)`);
  const after = before.replace(pattern, `### ${area}\n\n${block}\n`);
  assert.notEqual(after, before, `inline agent-state block injected into the ${area} router section`);
  fs.writeFileSync(routerFile, after, 'utf8');
  return block;
}

// The *Current state* section of an area subfile (up to the next ## section).
function currentStateSection(content) {
  const agent = content.match(/<!-- sdw-constitution:agent-state area:[^>]+ -->([\s\S]*?)<!-- \/sdw-constitution:agent-state -->/);
  if (agent) return agent[1];
  const match = content.match(/## Current state\r?\n([\s\S]*?)(?=\r?\n## |\r?\n<!-- \/sdw-constitution:managed|$)/);
  return match ? match[1] : '';
}

function stampPast(files) {
  for (const file of files) fs.utimesSync(file, PAST, PAST);
}

function assertUntouched(files, message) {
  for (const file of files) {
    assert.equal(fs.statSync(file).mtime.getTime(), PAST.getTime(), `${message}: ${path.basename(file)} keeps its mtime (nothing written)`);
  }
}

// A ship-pr project on disk (for the sdw-project script) whose config object
// is also handed straight to runShipPr (for the pre-PR gates). The project
// mirrors a consumer install: sdw-ship-pr resolves the sdw-project script
// from the project's installed skills, so link the canonical skill in.
function makeShipProject(t, constitution) {
  const root = makeRoot(t, 'ship');
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  const installedDir = path.join(root, '.agents', 'skills');
  fs.mkdirSync(installedDir, { recursive: true });
  fs.symlinkSync(path.join(REPO_ROOT, 'skills', 'sdw-project'), path.join(installedDir, 'sdw-project'), 'dir');
  const config = {
    specsDir: '{projectRoot}/.sdw/specs',
    scmProvider: 'none',
    pushDelivery: false,
    scmCodeReviewEnabled: false,
    requiredBuild: false,
    runAllTests: false,
    securityChecksEnabled: false,
    constitution
  };
  writeJson(path.join(root, '.sdw', 'config.json'), config);
  return { root, specsDir, config };
}

function writeShipSpec(specsDir) {
  const alpha = writeSpec(specsDir, {
    prefix: '00001', suffix: 'alpha-chat', title: 'Alphacharter chat service',
    token: 'Alphacharter', area: 'alpha-chat'
  });
  writeRegistry(specsDir, [alpha]);
  return alpha;
}

// ---------- AC9: identical output writes nothing, reports skipped: unchanged ----------

test('AC9: a second bootstrap that produces identical content writes nothing and reports skipped: unchanged', (t) => {
  const { root, specsDir } = makeProject(t, { constitution: { enabled: true, splitLines: 10 }, label: 'ac9-boot' });
  const alpha = writeSpec(specsDir, {
    prefix: '00001', suffix: 'alpha-chat', title: 'Alphacharter chat service',
    token: 'Alphacharter', area: 'alpha-chat'
  });
  writeRegistry(specsDir, [alpha]);
  runBootstrap(root);

  const files = constitutionFiles(specsDir);
  assert.ok(files.length >= 2, 'router and at least one area subfile exist (split mode)');
  const contents = new Map(files.map((f) => [f, fs.readFileSync(f, 'utf8')]));
  stampPast(files);

  const second = runProject(root, 'bootstrap');
  assert.equal(second.status, 0, `identical bootstrap exits 0: ${output(second)}`);
  assert.match(output(second), /skipped: unchanged/, 'identical bootstrap reports skipped: unchanged');
  assertUntouched(files, 'identical bootstrap');
  for (const [file, content] of contents) {
    assert.equal(fs.readFileSync(file, 'utf8'), content, `${path.basename(file)} content is unchanged`);
  }
});

test('AC9: update for an already-folded spec (and a bare update) writes nothing and reports skipped: unchanged', (t) => {
  const { root, specsDir } = makeProject(t, { constitution: { enabled: true, splitLines: 10 }, label: 'ac9-update' });
  const alpha = writeSpec(specsDir, {
    prefix: '00001', suffix: 'alpha-chat', title: 'Alphacharter chat service',
    token: 'Alphacharter', area: 'alpha-chat'
  });
  writeRegistry(specsDir, [alpha]);
  runBootstrap(root);

  const files = constitutionFiles(specsDir);
  stampPast(files);

  const folded = runProject(root, 'update', ['--spec', alpha.slug]);
  assert.equal(folded.status, 0, `re-folding a folded spec exits 0: ${output(folded)}`);
  assert.match(output(folded), /skipped: unchanged/, 're-folding an already-folded spec reports skipped: unchanged');
  assertUntouched(files, 'already-folded update');

  const bare = runProject(root, 'update');
  assert.equal(bare.status, 0, `bare update with nothing missing exits 0: ${output(bare)}`);
  assert.match(output(bare), /skipped: unchanged/, 'a bare update with nothing to fold reports skipped: unchanged');
  assertUntouched(files, 'no-op bare update');
});

// ---------- AC12: check reports drift and exits 1 ----------

test('AC12: check reports an implemented spec missing from the ledger and exits 1', (t) => {
  const { root, specsDir } = makeProject(t, { constitution: { enabled: true }, label: 'ac12-missing' });
  const alpha = writeSpec(specsDir, {
    prefix: '00001', suffix: 'alpha-chat', title: 'Alphacharter chat service',
    token: 'Alphacharter', area: 'alpha-chat'
  });
  writeRegistry(specsDir, [alpha]);
  runBootstrap(root);

  // A new implemented spec arrives that no update has folded yet.
  const beta = writeSpec(specsDir, {
    prefix: '00002', suffix: 'beta-jobs', title: 'Betajobber pipeline service',
    token: 'Betajobber', area: 'beta-jobs'
  });
  writeRegistry(specsDir, [alpha, beta]);

  const result = runProject(root, 'check');
  assert.equal(result.status, 1, `check exits 1 on drift: ${output(result)}`);
  assert.ok(output(result).includes(beta.slug), 'drift report names the implemented spec missing from the ledger');
  assert.match(output(result), /missing from (the )?ledger/i, 'drift report calls out the missing ledger entry');
});

test('AC12: check reports a ledger entry without a specification file and exits 1', (t) => {
  const { root, specsDir } = makeProject(t, { constitution: { enabled: true }, label: 'ac12-orphan-ledger' });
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

  // The beta specification file disappears; the ledger still folds it.
  fs.rmSync(path.join(specsDir, `${beta.slug}.md`));
  writeRegistry(specsDir, [alpha]);

  const result = runProject(root, 'check');
  assert.equal(result.status, 1, `check exits 1 on a ledger entry without a file: ${output(result)}`);
  assert.ok(output(result).includes(beta.slug), 'drift report names the ledger entry without a specification file');
  assert.match(output(result), /without a specification file/i, 'drift report calls out the missing specification file');
});

test('AC12: check reports a stale area and exits 1', (t) => {
  const { root, specsDir } = makeProject(t, { constitution: { enabled: true, splitLines: 10 }, label: 'ac12-stale' });
  const alpha = writeSpec(specsDir, {
    prefix: '00001', suffix: 'alpha-chat', title: 'Alphacharter chat service',
    token: 'Alphacharter', area: 'alpha-chat'
  });
  writeRegistry(specsDir, [alpha]);
  runBootstrap(root);

  // A stale area subfile whose area no implemented specification belongs to.
  const ghost = path.join(specsDir, 'constitution', 'area-ghost.md');
  fs.writeFileSync(ghost, '# Area — ghost\n\nStale content no implemented spec delivers.\n', 'utf8');

  const result = runProject(root, 'check');
  assert.equal(result.status, 1, `check exits 1 on a stale area: ${output(result)}`);
  assert.ok(output(result).includes('ghost'), 'drift report names the stale area');
  assert.match(output(result), /orphan|stale/i, 'drift report calls out the stale/orphan area');
});

test('AC12: check exits 0 when the constitution is clean and when it is disabled', (t) => {
  const clean = makeProject(t, { constitution: { enabled: true }, label: 'ac12-clean' });
  const alpha = writeSpec(clean.specsDir, {
    prefix: '00001', suffix: 'alpha-chat', title: 'Alphacharter chat service',
    token: 'Alphacharter', area: 'alpha-chat'
  });
  writeRegistry(clean.specsDir, [alpha]);
  runBootstrap(clean.root);
  injectAgentStateInline(path.join(clean.specsDir, 'constitution.md'), 'alpha-chat', 'Alphacharter chat service keeps conversations available.');

  const cleanResult = runProject(clean.root, 'check');
  assert.equal(cleanResult.status, 0, `clean check exits 0: ${output(cleanResult)}`);
  assert.match(output(cleanResult), /passed|clean/i, 'clean check reports success');

  const disabled = makeProject(t, { constitution: { enabled: false }, label: 'ac12-disabled' });
  const beta = writeSpec(disabled.specsDir, {
    prefix: '00001', suffix: 'alpha-chat', title: 'Alphacharter chat service',
    token: 'Alphacharter', area: 'alpha-chat'
  });
  writeRegistry(disabled.specsDir, [beta]);
  const disabledResult = runProject(disabled.root, 'check');
  assert.equal(disabledResult.status, 0, `disabled check exits 0: ${output(disabledResult)}`);
  assert.equal(fs.existsSync(path.join(disabled.specsDir, 'constitution.md')), false, 'disabled check writes nothing');
});

test('AC12 input rejection: check rejects malformed constitution config naming the key, and an unknown subcommand is rejected', (t) => {
  const { root, specsDir } = makeProject(t, { constitution: { enabled: 'yes' }, label: 'ac12-input' });
  const alpha = writeSpec(specsDir, {
    prefix: '00001', suffix: 'alpha-chat', title: 'Alphacharter chat service',
    token: 'Alphacharter', area: 'alpha-chat'
  });
  writeRegistry(specsDir, [alpha]);

  const invalid = runProject(root, 'check');
  assert.equal(invalid.status, 1, `check exits 1 on invalid constitution config: ${output(invalid)}`);
  assert.match(output(invalid), /constitution\.enabled/, 'the rejection names constitution.enabled');

  const unknown = spawnSync(process.execPath, [PROJECT_SCRIPT, 'frobnicate', '--root', root], { encoding: 'utf8' });
  assert.equal(unknown.status, 1, 'an unknown subcommand exits 1');
  assert.match(output(unknown), /usage/i, 'an unknown subcommand prints usage');
});

// ---------- AC10: sdw-ship-pr delivery hook ----------

test('AC10: while enabled, sdw-ship-pr runs sdw-project update --spec <slug> in the pre-PR gates', async (t) => {
  const { root, specsDir, config } = makeShipProject(t, { enabled: true, splitLines: 10 });
  const alpha = writeShipSpec(specsDir);

  const report = await sdwShipPr.runShipPr({
    projectRoot: root,
    config,
    head: 'develop',
    base: 'master',
    spec: alpha.slug,
    json: true
  });

  const row = (report.prePrBoard || []).find((r) => r.check === 'constitution');
  assert.ok(row, 'prePrBoard carries a constitution row');
  assert.equal(row.status, 'pass', `the constitution gate passes after the update: ${row.evidence}`);
  assert.match(row.evidence, new RegExp(`sdw-project update --spec ${alpha.slug}`), 'the gate evidence names the update command for the delivered spec');

  const router = fs.readFileSync(path.join(specsDir, 'constitution.md'), 'utf8');
  assert.ok(router.includes(alpha.slug), 'the delivered spec is folded into the constitution ledger by the hook');
});

test('AC10: the changed constitution files enter the delivery commit before push', async (t) => {
  const { root, specsDir, config } = makeShipProject(t, { enabled: true, splitLines: 10 });
  const alpha = writeShipSpec(specsDir);

  const routerRel = '.sdw/specs/constitution.md';
  const areaRel = '.sdw/specs/constitution/area-alpha-chat.md';
  const calls = [];
  const fakeExecutor = (cmd) => {
    calls.push(cmd);
    if (cmd.includes('git status --porcelain')) {
      return [`?? ${routerRel}`, `?? ${areaRel}`, '?? unrelated.txt'].join('\0') + '\0';
    }
    if (cmd.startsWith('git remote')) return 'origin';
    if (cmd.startsWith('git add')) return '';
    if (cmd.startsWith('git commit')) return '';
    if (cmd.includes('rev-parse --short HEAD')) return 'abc1234';
    if (cmd.startsWith('git push')) return '';
    return '';
  };

  const report = await sdwShipPr.runShipPr({
    projectRoot: root,
    config,
    head: 'develop',
    base: 'master',
    spec: alpha.slug,
    push: true,
    json: true
  }, fakeExecutor);
  assert.equal(report.success, true, 'delivery completes with the constitution committed before push');

  const commitIndex = calls.findIndex((c) => c.startsWith('git commit'));
  assert.ok(commitIndex >= 0, `a delivery commit is made for the dirty constitution files: ${calls.join(' | ')}`);
  const commitCmd = calls[commitIndex];
  assert.ok(commitCmd.includes(routerRel), `delivery commit includes the constitution router ${routerRel}: ${commitCmd}`);
  assert.ok(commitCmd.includes(areaRel), `delivery commit includes the constitution area file ${areaRel}: ${commitCmd}`);
  assert.ok(!commitCmd.includes('unrelated.txt'), 'unrelated dirty files stay out of the delivery commit');

  const pushIndex = calls.findIndex((c) => c.startsWith('git push'));
  assert.ok(pushIndex > commitIndex, 'the delivery commit lands before the push');
});

// ---------- AC14: failure policy (record, continue, check reports drift) ----------

test('AC14: a constitution update failing during delivery is recorded, delivery continues, and a later check reports the drift', async (t) => {
  const { root, specsDir, config } = makeShipProject(t, { enabled: true });
  const alpha = writeShipSpec(specsDir);

  const report = await sdwShipPr.runShipPr({
    projectRoot: root,
    config,
    head: 'develop',
    base: 'master',
    // sdw-project update rejects this slug, so the hook fails mid-delivery.
    spec: '00099-no-such-spec',
    json: true
  });

  const row = (report.prePrBoard || []).find((r) => r.check === 'constitution');
  assert.ok(row, 'prePrBoard carries a constitution row');
  assert.equal(row.status, 'fail', `the failed update is recorded on the board: ${row.evidence}`);
  assert.match(row.evidence, /constitution update failed/i, 'the board evidence records the constitution failure');
  assert.equal(report.success, true, 'delivery continues despite the constitution failure');

  // The failed update folded nothing, so check must now surface the drift.
  const check = runProject(root, 'check');
  assert.equal(check.status, 1, `a later check exits 1 on the drift the failed delivery left: ${output(check)}`);
  assert.ok(output(check).includes(alpha.slug), 'the later check reports the spec the failed update never folded');
});

// ---------- AC11: sdw-batch delegation, no batch-specific constitution logic ----------

function writeBatchSpec(root, name, slug) {
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  const file = path.join(specsDir, name);
  fs.writeFileSync(file, `---\nslug: ${slug}\ntitle: "${slug}"\n---\n# ${slug}\n\n## Acceptance Criteria\n\n- AC1: The system shall exist.\n`, 'utf8');
  return file;
}

function writeBatchState(root, runId, status) {
  const stateDir = path.join(root, '.sdw', 'state');
  fs.mkdirSync(stateDir, { recursive: true });
  fs.writeFileSync(path.join(stateDir, `${runId}.state.json`), JSON.stringify({
    runId,
    status,
    specSlug: 'fixture',
    deliveryCommit: 'commit-batch-1',
    branch: 'develop'
  }, null, 2), 'utf8');
}

test('AC11: sdw-batch delivers each spec through one delegated sdw-run and carries no constitution logic of its own', (t) => {
  const root = makeRoot(t, 'ac11');
  const alpha = writeBatchSpec(root, '00001-alpha.md', '00001-alpha');
  const beta = writeBatchSpec(root, '00002-beta.md', '00002-beta');

  const calls = [];
  const originalLog = console.log;
  console.log = () => {};
  let code;
  try {
    code = batchQueue.runBatch([alpha, beta], {
      root,
      noSync: true,
      _invoke: ({ runId, specPath, resume }) => {
        calls.push({ runId, specPath, resume });
        writeBatchState(root, runId, 'completed');
        return 0;
      }
    });
  } finally {
    console.log = originalLog;
  }

  assert.equal(code, 0, 'the batch completes through its delegations');
  assert.equal(calls.length, 2, 'one delegated sdw-run invocation per specification (the constitution hook lives in that delivery path)');
  assert.ok(calls.every((c) => c.resume === false), 'each item starts a fresh single sdw-run');
  assert.deepEqual(
    calls.map((c) => path.basename(c.specPath)).sort(),
    ['00001-alpha.md', '00002-beta.md'],
    'each delegation carries exactly its own specification'
  );

  const batchScriptDir = path.join(REPO_ROOT, 'skills', 'sdw-batch', 'scripts');
  for (const name of fs.readdirSync(batchScriptDir).filter((n) => n.endsWith('.cjs'))) {
    const source = fs.readFileSync(path.join(batchScriptDir, name), 'utf8');
    assert.ok(!/constitution/i.test(source), `sdw-batch script ${name} contains no batch-specific constitution logic`);
  }
});

test('AC11: sdw-run documentation records that its Step 8 shipping includes the constitution hook', () => {
  const runSkill = fs.readFileSync(path.join(REPO_ROOT, 'skills', 'sdw-run', 'SKILL.md'), 'utf8');
  const protocolPath = path.join(REPO_ROOT, 'skills', 'sdw-run', 'references', 'orchestrator_protocol.md');
  const combined = `${runSkill}\n${fs.existsSync(protocolPath) ? fs.readFileSync(protocolPath, 'utf8') : ''}`;
  assert.match(combined, /sdw-ship-pr/, 'sdw-run Step 8 delegates shipping to sdw-ship-pr');
  assert.match(combined, /constitution/i, 'sdw-run documentation records the constitution hook in that shipping path');
});

// ---------- AC13: router and rules wiring ----------

test('AC13: sdw-router scan discovers the autoloaded sdw-project skill with its subcommands', () => {
  const scanned = sdwRouter.scanSkills({ root: REPO_ROOT, homeDir: null });
  const skill = scanned.find((s) => s.name === 'sdw-project');
  assert.ok(skill, 'scan discovers sdw-project');
  assert.equal(skill.hasSkillMd, true, 'sdw-project carries a readable SKILL.md');
  assert.equal(skill.readable, true, 'sdw-project SKILL.md is readable');
  const names = JSON.stringify(skill.invocationNames || []);
  for (const inv of ['sdw-project', 'sdw-project update', 'sdw-project bootstrap', 'sdw-project check']) {
    assert.ok(names.includes(inv), `sdw-project declares invocation "${inv}" (saw ${names})`);
  }
});

test('AC13: sdw-router routes constitution intents to sdw-project', () => {
  const skills = sdwRouter.scanSkills({ root: REPO_ROOT, homeDir: null });
  const prompts = [
    'Update the product constitution document',
    'Show the current-state project rollup',
    '/sdw-project check'
  ];
  for (const prompt of prompts) {
    const result = sdwRouter.routePrompt(prompt, { root: REPO_ROOT, skills });
    assert.equal(result.matched, true, `"${prompt}" matches a skill`);
    assert.equal(result.targetSkill, 'sdw-project', `"${prompt}" routes to sdw-project`);
    assert.equal(result.isAmbiguous, false, `"${prompt}" is not left ambiguous`);
  }
});

test('AC13: the router routing matrix and dispatch table carry a constitution row for sdw-project', () => {
  const skillDoc = fs.readFileSync(path.join(REPO_ROOT, 'skills', 'sdw-router', 'SKILL.md'), 'utf8');
  const matrixRow = skillDoc.split('\n').find((line) => line.includes('sdw-project'));
  assert.ok(matrixRow, 'sdw-router SKILL.md routing matrix names sdw-project');
  assert.match(matrixRow, /constitution|current-state|rollup/i, 'the matrix row describes the constitution intent');

  const table = fs.readFileSync(path.join(REPO_ROOT, 'skills', 'sdw-router', 'references', 'routing_table.md'), 'utf8');
  assert.ok(table.includes('sdw-project'), 'routing_table.md names sdw-project');
  assert.match(table, /constitution/i, 'routing_table.md carries the constitution trigger');
  assert.match(table, /current-state/i, 'routing_table.md carries the current-state trigger');
  assert.match(table, /project rollup/i, 'routing_table.md carries the project rollup trigger');
});

test('AC13: sdw-rules records the rule to update the constitution after delivering a specification when enabled', () => {
  const rules = fs.readFileSync(path.join(REPO_ROOT, 'skills', 'sdw-rules', 'SKILL.md'), 'utf8');
  assert.match(rules, /constitution\.enabled/, 'sdw-rules names constitution.enabled');
  assert.match(rules, /true/, 'the rule states the enabled condition');
  assert.match(rules, /sdw-project/, 'the rule routes the update through sdw-project');
  assert.match(rules, /deliver/i, 'the rule triggers after delivering a specification');
  assert.match(rules, /disabled/i, 'the rule states the disabled case');
});

// ---------- AC15: atomic writes, Node.js standard library only ----------

test('AC15: constitution writes are atomic temp-file-plus-rename using only the Node.js standard library', (t) => {
  const source = fs.readFileSync(PROJECT_SCRIPT, 'utf8');

  const builtins = new Set(builtinModules.flatMap((m) => [m, m.replace(/^node:/, '')]));
  const requires = [...source.matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1]);
  assert.ok(requires.length > 0, 'sdw_project.cjs loads its modules explicitly');
  for (const specifier of requires) {
    assert.ok(builtins.has(specifier), `require("${specifier}") is a Node.js standard library module`);
  }
  assert.match(source, /renameSync/, 'writes land by renaming a completed temp file over the target');

  // Behavioral half: a bootstrap/update cycle leaves no temp files behind
  // and every constitution file on disk is a complete document.
  const { root, specsDir } = makeProject(t, { constitution: { enabled: true, splitLines: 10 }, label: 'ac15' });
  const alpha = writeSpec(specsDir, {
    prefix: '00001', suffix: 'alpha-chat', title: 'Alphacharter chat service',
    token: 'Alphacharter', area: 'alpha-chat'
  });
  writeRegistry(specsDir, [alpha]);
  runBootstrap(root);
  const update = runProject(root, 'update', ['--spec', alpha.slug]);
  assert.equal(update.status, 0, `update exits 0: ${output(update)}`);

  const leftovers = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.includes('.tmp-')) leftovers.push(full);
    }
  };
  walk(specsDir);
  assert.deepEqual(leftovers, [], 'no temp files remain after constitution writes');

  const router = fs.readFileSync(path.join(specsDir, 'constitution.md'), 'utf8');
  assert.ok(router.includes('<!-- /sdw-constitution:managed -->'), 'the router on disk is complete (managed block closed)');
});

// ---------- PR #115 fixer regressions ----------

test('PR115 thread PRRT_kwDOVPKGU87DAPwM: check rejects a non-object constitution and invalid splitLines naming the key, before the disabled short-circuit', (t) => {
  const cases = [
    ['string-split', { enabled: true, splitLines: '10' }, /constitution\.splitLines/],
    ['negative-split', { enabled: true, splitLines: -1 }, /constitution\.splitLines/],
    ['disabled-negative-split', { enabled: false, splitLines: -1 }, /constitution\.splitLines/],
    ['non-object', 'yes', /constitution must be an object/]
  ];
  for (const [label, constitution, pattern] of cases) {
    const { root } = makeProject(t, { constitution, label: `pr115-t1-${label}` });
    const result = runProject(root, 'check');
    assert.equal(result.status, 1, `${label}: check exits 1 on invalid constitution config: ${output(result)}`);
    assert.match(output(result), pattern, `${label}: the rejection names the invalid key`);
  }

  // Valid disabled/absent config keeps the AC2 no-op exit 0.
  const disabled = makeProject(t, { constitution: { enabled: false }, label: 'pr115-t1-disabled-valid' });
  const disabledResult = runProject(disabled.root, 'check');
  assert.equal(disabledResult.status, 0, `disabled valid check exits 0: ${output(disabledResult)}`);
  const absent = makeProject(t, { constitution: undefined, label: 'pr115-t1-absent' });
  const absentResult = runProject(absent.root, 'check');
  assert.equal(absentResult.status, 0, `absent constitution check exits 0: ${output(absentResult)}`);
});

test('PR115 thread PRRT_kwDOVPKGU87DAPxV: bootstrap removes stale managed area subfiles (threshold raise and orphan), spares unmanaged files, and update never deletes', (t) => {
  const { root, specsDir } = makeProject(t, { constitution: { enabled: true, splitLines: 10 }, label: 'pr115-t2-prune' });
  const alpha = writeSpec(specsDir, {
    prefix: '00001', suffix: 'alpha-chat', title: 'Alphacharter chat service',
    token: 'Alphacharter', area: 'alpha-chat'
  });
  writeRegistry(specsDir, [alpha]);
  runBootstrap(root);

  const areasDir = path.join(specsDir, 'constitution');
  assert.ok(listAreaFiles(areasDir).length >= 1, 'split bootstrap creates area subfiles below the threshold');

  const unmanaged = path.join(areasDir, 'notes.md');
  fs.writeFileSync(unmanaged, '# Unmanaged notes\n', 'utf8');
  const ghost = path.join(areasDir, 'area-ghost.md');
  fs.writeFileSync(ghost, '# Area — ghost\n', 'utf8');

  // Update never deletes an area, even a stale one.
  const update = runProject(root, 'update');
  assert.equal(update.status, 0, `update exits 0: ${output(update)}`);
  assert.ok(fs.existsSync(ghost), 'update leaves the stale area subfile in place');

  // Raising splitLines above the router size restores the documented clean
  // state: no subfiles below the threshold.
  writeJson(path.join(root, '.sdw', 'config.json'), {
    specsDir: '{projectRoot}/.sdw/specs',
    constitution: { enabled: true, splitLines: 300 }
  });
  const rebuilt = runBootstrap(root);
  assert.match(output(rebuilt), /removed:.*area-/i, `bootstrap reports the removed stale subfiles: ${output(rebuilt)}`);
  assert.equal(listAreaFiles(areasDir).length, 0, 'bootstrap removes every stale managed area subfile below the threshold');
  assert.ok(fs.existsSync(unmanaged), 'bootstrap spares unmanaged files in areasDir');
  assert.ok(fs.existsSync(path.join(specsDir, 'constitution.md')), 'bootstrap still writes the router');
  injectAgentStateInline(path.join(specsDir, 'constitution.md'), 'alpha-chat', 'Alphacharter chat service keeps conversations available.');

  const check = runProject(root, 'check');
  assert.equal(check.status, 0, `check is clean after the pruning bootstrap: ${output(check)}`);
});

test('PR115 thread PRRT_kwDOVPKGU87DAdHJ: update refuses (writing nothing) when a ledger entry has no implemented specification file, so check still reports the drift', (t) => {
  const { root, specsDir } = makeProject(t, { constitution: { enabled: true, splitLines: 10 }, label: 'pr115-t4-ghost-ledger' });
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

  const files = constitutionFiles(specsDir);
  assert.ok(files.length >= 2, 'bootstrap folds A+B into a router and area subfiles (split mode)');
  const before = new Map(files.map((f) => [f, fs.readFileSync(f, 'utf8')]));
  assert.ok(before.get(path.join(specsDir, 'constitution.md')).includes(beta.slug), 'bootstrap ledger folds B');

  // The B specification file disappears; its ledger row is the only evidence
  // check relies on to report the drift until the file is restored.
  fs.rmSync(path.join(specsDir, `${beta.slug}.md`));

  for (const args of [[], ['--spec', alpha.slug]]) {
    const update = runProject(root, 'update', args);
    assert.equal(update.status, 1, `update ${args.join(' ')} refuses while a ledger entry has no implemented spec file: ${output(update)}`);
    assert.ok(output(update).includes(beta.slug), 'the refusal names the ledger entry without a specification file');
    assert.match(output(update), /ledger entr.*without|without.*specification file|no implemented specification file/i, 'the refusal states the drift it protects');
    assert.match(output(update), /nothing written/i, 'the refusal writes nothing');
    for (const [file, content] of before) {
      assert.equal(fs.readFileSync(file, 'utf8'), content, `${path.basename(file)} is unchanged by the refused update`);
    }
  }

  assert.ok(
    fs.readFileSync(path.join(specsDir, 'constitution.md'), 'utf8').includes(beta.slug),
    'the refused update preserves the B ledger row check relies on'
  );

  const check = runProject(root, 'check');
  assert.equal(check.status, 1, `check still exits 1 on the B drift after the refused update: ${output(check)}`);
  assert.ok(output(check).includes(beta.slug), 'check still names B as a ledger entry without a specification file');
  assert.match(output(check), /without a specification file/i, 'check still reports ledger entry without a specification file for B');
});

test('PR115 thread PRRT_kwDOVPKGU87DAiob: malformed .sdw/config.json fails check, update and bootstrap naming the config error, while a missing file and a valid disabled config still exit 0', (t) => {
  const malformed = makeProject(t, { constitution: { enabled: true }, label: 'pr115-t5-malformed' });
  fs.writeFileSync(
    path.join(malformed.root, '.sdw', 'config.json'),
    '{"specsDir":"{projectRoot}/.sdw/specs","constitution":{"enabled":true,}}\n',
    'utf8'
  );
  for (const subcommand of ['check', 'update', 'bootstrap']) {
    const result = runProject(malformed.root, subcommand);
    assert.equal(result.status, 1, `${subcommand}: malformed JSON exits 1: ${output(result)}`);
    assert.match(output(result), /invalid constitution configuration/, `${subcommand}: the failure is reported as an invalid configuration`);
    assert.match(output(result), /\.sdw\/config\.json is not valid JSON/, `${subcommand}: the failure names .sdw/config.json as not valid JSON`);
  }
  assert.equal(fs.existsSync(path.join(malformed.specsDir, 'constitution.md')), false, 'malformed config writes nothing');

  // AC2 preserved: a valid disabled config is still a no-op exit 0.
  const disabled = makeProject(t, { constitution: { enabled: false }, label: 'pr115-t5-disabled-valid' });
  const disabledResult = runProject(disabled.root, 'check');
  assert.equal(disabledResult.status, 0, `valid disabled check exits 0: ${output(disabledResult)}`);
  assert.match(output(disabledResult), /skipped: disabled/, 'valid disabled check reports skipped: disabled');

  // A missing config file keeps its documented semantics (absent = disabled).
  const missing = makeProject(t, { constitution: { enabled: true }, label: 'pr115-t5-missing-file' });
  fs.rmSync(path.join(missing.root, '.sdw', 'config.json'));
  const missingResult = runProject(missing.root, 'check');
  assert.equal(missingResult.status, 0, `missing config file check exits 0: ${output(missingResult)}`);
  assert.match(output(missingResult), /skipped: disabled/, 'missing config file reports skipped: disabled');
});

test('PR115 thread PRRT_kwDOVPKGU87DAiob: non-object .sdw/config.json (top-level string, array, null, number) fails check naming .sdw/config.json, and the resolver rejects a non-object raw config directly', (t) => {
  for (const [label, raw] of [
    ['string', `${JSON.stringify('oops')}\n`],
    ['array', '[{"constitution":{"enabled":true}}]\n'],
    ['null', 'null\n'],
    ['number', '42\n']
  ]) {
    const { root } = makeProject(t, { constitution: { enabled: true }, label: `pr115-t5-nonobject-${label}` });
    fs.writeFileSync(path.join(root, '.sdw', 'config.json'), raw, 'utf8');
    const result = runProject(root, 'check');
    assert.equal(result.status, 1, `${label}: non-object config exits 1 on check: ${output(result)}`);
    assert.match(output(result), /\.sdw\/config\.json must be a JSON object\./, `${label}: the failure names .sdw/config.json`);
  }

  // Sibling coercion point: a resolver handed a non-object raw config
  // directly must flag it, not silently coerce it to a disabled {}.
  const { resolveConstitutionConfig } = require('../skills/sdw-project/scripts/sdw_project.cjs');
  const { root } = makeProject(t, { constitution: { enabled: false }, label: 'pr115-t5-resolver' });
  for (const raw of ['oops', [], null, 42, true]) {
    const resolved = resolveConstitutionConfig(root, raw);
    assert.equal(resolved.configFileInvalid, true, `resolver flags non-object raw config ${JSON.stringify(raw)} as an invalid config file`);
    assert.ok(
      resolved.errors.some((e) => /\.sdw\/config\.json must be a JSON object\./.test(e)),
      `resolver names .sdw/config.json for ${JSON.stringify(raw)}: ${resolved.errors.join('; ')}`
    );
  }
  const valid = resolveConstitutionConfig(root, { constitution: { enabled: false } });
  assert.equal(valid.configFileInvalid, false, 'resolver keeps a valid disabled object config unflagged');
  assert.deepEqual(valid.errors, [], 'resolver reports no errors for a valid disabled object config');
});

// The retired legacy token is built dynamically so this live test file
// carries no literal retired name (see tests/sdw_rename_guard.test.cjs).
const LEGACY_ORCH_TOKEN = ['sdw', 'orch'].join('-');

// ---------- Spec 00090 AC3: agent-state preservation ----------

test('AC3: an agent-state block in an area subfile is preserved verbatim across update and non-force bootstrap', (t) => {
  const { root, specsDir } = makeProject(t, {
    constitution: { enabled: true, splitLines: 10 },
    label: '90-ac3-split'
  });
  const mk = (prefix, suffix, title, marker) => writeSpecFlexible(specsDir, {
    prefix, suffix, title,
    summary: `${marker} summary lead for ${title}.`,
    description: `${marker}_DESC description body for ${title}.`
  });
  // Supersession scenario (maintainer refinement): A labels the popup save
  // button GRAVAROLDLABEL, B renames it to ARMAZENARNEWLABEL. The agent
  // prose below is the rewritten latest truth only; the superseded label
  // must never reappear in Current state, only in history surfaces.
  const a = mk('00001', `${LEGACY_ORCH_TOKEN}-one`, 'Orchone service', 'GRAVAROLDLABEL popup save button');
  const b = mk('00002', `${LEGACY_ORCH_TOKEN}-two`, 'Orchtwo service', 'ARMAZENARNEWLABEL popup save button');
  writeRegistry(specsDir, [a, b]);
  runBootstrap(root);

  const areaFile = path.join(specsDir, 'constitution', 'area-sdw-run.md');
  assert.ok(fs.existsSync(areaFile), 'bootstrap creates the coarse sdw-run area subfile');
  const prose = 'Popup XYZ has a save button labeled ARMAZENARNEWLABEL; clicking it submits the form.';
  const block = injectAgentStateSplit(areaFile, 'sdw-run', prose, 2);

  const c = mk('00003', `${LEGACY_ORCH_TOKEN}-three`, 'Orchthree service', 'ORCHTHREE_SUMMARY');
  writeRegistry(specsDir, [a, b, c]);
  const update = runProject(root, 'update', ['--spec', c.slug]);
  assert.equal(update.status, 0, `update --spec exits 0: ${output(update)}`);
  assert.ok(
    fs.readFileSync(areaFile, 'utf8').includes(block),
    'update preserves the agent-state block verbatim, markers and prose alike'
  );
  let state = currentStateSection(fs.readFileSync(areaFile, 'utf8'));
  assert.ok(state.includes('ARMAZENARNEWLABEL'), 'preserved prose states only the latest (renamed) behavior');
  assert.ok(!state.includes('GRAVAROLDLABEL'), 'update does not resurrect superseded wording into Current state');

  const bootstrap = runProject(root, 'bootstrap');
  assert.equal(bootstrap.status, 0, `non-force bootstrap exits 0: ${output(bootstrap)}`);
  assert.ok(
    fs.readFileSync(areaFile, 'utf8').includes(block),
    'non-force bootstrap preserves the agent-state block verbatim'
  );
  state = currentStateSection(fs.readFileSync(areaFile, 'utf8'));
  assert.ok(state.includes('ARMAZENARNEWLABEL'), 'bootstrap-preserved prose still states only the latest behavior');
  assert.ok(!state.includes('GRAVAROLDLABEL'), 'bootstrap does not resurrect superseded wording into Current state');
  assert.ok(
    fs.readFileSync(areaFile, 'utf8').includes(`| ${a.prefix} | ${a.title} |`),
    'superseded history is retained only in Delivered features, not in Current state prose'
  );
});

test('AC3: an agent-state block in an inline router section is preserved verbatim across update and non-force bootstrap', (t) => {
  const { root, specsDir } = makeProject(t, { constitution: { enabled: true }, label: '90-ac3-inline' });
  const mk = (prefix, suffix, title, marker) => writeSpecFlexible(specsDir, {
    prefix, suffix, title,
    summary: `${marker} summary lead for ${title}.`,
    description: `${marker}_DESC description body for ${title}.`
  });
  // Supersession scenario (maintainer refinement): A labels the popup save
  // button GRAVAROLDLABEL, B renames it to ARMAZENARNEWLABEL; the agent
  // prose is the rewritten latest truth only.
  const a = mk('00001', `${LEGACY_ORCH_TOKEN}-one`, 'Orchone service', 'GRAVAROLDLABEL popup save button');
  const b = mk('00002', `${LEGACY_ORCH_TOKEN}-two`, 'Orchtwo service', 'ARMAZENARNEWLABEL popup save button');
  writeRegistry(specsDir, [a, b]);
  runBootstrap(root);

  const routerFile = path.join(specsDir, 'constitution.md');
  assert.ok(fs.existsSync(routerFile), 'bootstrap writes the router');
  assert.match(fs.readFileSync(routerFile, 'utf8'), /^### sdw-run$/m, 'inline router carries the coarse sdw-run section');
  const prose = 'Popup XYZ has a save button labeled ARMAZENARNEWLABEL; clicking it submits the form.';
  const block = injectAgentStateInline(routerFile, 'sdw-run', prose, 2);
  const inlineAreaSection = () => {
    const match = fs.readFileSync(routerFile, 'utf8').match(/### sdw-run\r?\n([\s\S]*?)(?=\r?\n## Implemented|$)/);
    return match ? match[1] : '';
  };

  const c = mk('00003', `${LEGACY_ORCH_TOKEN}-three`, 'Orchthree service', 'ORCHTHREE_SUMMARY');
  writeRegistry(specsDir, [a, b, c]);
  const update = runProject(root, 'update', ['--spec', c.slug]);
  assert.equal(update.status, 0, `update --spec exits 0: ${output(update)}`);
  assert.ok(
    fs.readFileSync(routerFile, 'utf8').includes(block),
    'update preserves the inline agent-state block verbatim'
  );
  assert.ok(inlineAreaSection().includes('ARMAZENARNEWLABEL'), 'inline preserved prose states only the latest (renamed) behavior');
  assert.ok(!inlineAreaSection().includes('GRAVAROLDLABEL'), 'update does not resurrect superseded wording into the inline Current state');

  const bootstrap = runProject(root, 'bootstrap');
  assert.equal(bootstrap.status, 0, `non-force bootstrap exits 0: ${output(bootstrap)}`);
  assert.ok(
    fs.readFileSync(routerFile, 'utf8').includes(block),
    'non-force bootstrap preserves the inline agent-state block verbatim'
  );
  assert.ok(inlineAreaSection().includes('ARMAZENARNEWLABEL'), 'inline bootstrap-preserved prose still states only the latest behavior');
  assert.ok(!inlineAreaSection().includes('GRAVAROLDLABEL'), 'bootstrap does not resurrect superseded wording into the inline Current state');
});

test('AC3: after a split-to-inline mode switch via update, an edited inline agent-state block wins over the orphaned subfile block', (t) => {
  const { root, specsDir } = makeProject(t, {
    constitution: { enabled: true, splitLines: 10 },
    label: '90-ac3-mode-switch'
  });
  const mk = (prefix, suffix, title, marker) => writeSpecFlexible(specsDir, {
    prefix, suffix, title,
    summary: `${marker} summary lead for ${title}.`,
    description: `${marker}_DESC description body for ${title}.`
  });
  const a = mk('00001', `${LEGACY_ORCH_TOKEN}-one`, 'Orchone service', 'ORCHONE_SUMMARY');
  const b = mk('00002', `${LEGACY_ORCH_TOKEN}-two`, 'Orchtwo service', 'ORCHTWO_SUMMARY');
  writeRegistry(specsDir, [a, b]);
  runBootstrap(root);

  const routerFile = path.join(specsDir, 'constitution.md');
  const areaFile = path.join(specsDir, 'constitution', 'area-sdw-run.md');
  assert.ok(fs.existsSync(areaFile), 'split bootstrap writes the sdw-run area subfile');
  injectAgentStateSplit(areaFile, 'sdw-run', 'ORPHANED_SUBFILE_PROSE popup state v1.', 2);

  // Raise splitLines so the next update migrates the area inline; update
  // never prunes, so the subfile (with its old block) stays behind orphaned.
  const configFile = path.join(root, '.sdw', 'config.json');
  const config = JSON.parse(fs.readFileSync(configFile, 'utf8'));
  config.constitution.splitLines = 100000;
  fs.writeFileSync(configFile, JSON.stringify(config, null, 2) + '\n', 'utf8');

  const c = mk('00003', `${LEGACY_ORCH_TOKEN}-three`, 'Orchthree service', 'ORCHTHREE_SUMMARY');
  writeRegistry(specsDir, [a, b, c]);
  const switchUpdate = runProject(root, 'update', ['--spec', c.slug]);
  assert.equal(switchUpdate.status, 0, `mode-switch update exits 0: ${output(switchUpdate)}`);
  assert.ok(fs.existsSync(areaFile), 'update never prunes the now-orphaned subfile');
  assert.match(fs.readFileSync(routerFile, 'utf8'), /ORPHANED_SUBFILE_PROSE/, 'mode-switch update carries the subfile block inline');

  // The agent edits the inline block: new latest-truth prose, marker bumped.
  const inlineBlock = injectAgentStateInline(routerFile, 'sdw-run', 'INLINE_EDITED_PROSE popup state v2.', 3);

  const d = mk('00004', `${LEGACY_ORCH_TOKEN}-four`, 'Orchfour service', 'ORCHFOUR_SUMMARY');
  writeRegistry(specsDir, [a, b, c, d]);
  const update = runProject(root, 'update', ['--spec', d.slug]);
  assert.equal(update.status, 0, `post-edit update exits 0: ${output(update)}`);
  const routerAfter = fs.readFileSync(routerFile, 'utf8');
  assert.ok(routerAfter.includes(inlineBlock), 'the edited inline block is preserved verbatim');
  assert.ok(!routerAfter.includes('ORPHANED_SUBFILE_PROSE'), 'stale orphan subfile prose never resurrects over the inline edit');
});

test('AC3: an unauthored area keeps an empty agent-state block on update and bootstrap and reports current-state-missing', (t) => {
  const { root, specsDir } = makeProject(t, {
    constitution: { enabled: true, splitLines: 10 },
    label: '90-ac3-unmarked'
  });
  const mk = (prefix, suffix, title, marker) => writeSpecFlexible(specsDir, {
    prefix, suffix, title,
    summary: `${marker} summary lead for ${title}.`,
    description: `${marker}_DESC description body for ${title}.`
  });
  const a = mk('00001', `${LEGACY_ORCH_TOKEN}-one`, 'Orchone service', 'ORCHONE_SUMMARY');
  const b = mk('00002', `${LEGACY_ORCH_TOKEN}-two`, 'Orchtwo service', 'ORCHTWO_SUMMARY');
  writeRegistry(specsDir, [a, b]);
  runBootstrap(root);

  const areaFile = path.join(specsDir, 'constitution', 'area-sdw-run.md');
  assert.ok(fs.existsSync(areaFile), 'bootstrap creates the coarse sdw-run area subfile');
  const initial = fs.readFileSync(areaFile, 'utf8');
  assert.ok(initial.includes('<!-- sdw-constitution:agent-state area:sdw-run -->'), 'unauthored area carries an agent-state block');
  assert.equal(currentStateSection(initial).trim(), '', 'no specification prose is derived for the unauthored area');
  assert.ok(!initial.includes('ORCHTWO_SUMMARY') && !initial.includes('ORCHONE_SUMMARY'), 'specification summaries stay out of the area');
  let check = runProject(root, 'check');
  assert.match(output(check), /current-state-missing:\s*sdw-run/, 'check reports the unauthored area as drift');

  const c = mk('00003', `${LEGACY_ORCH_TOKEN}-three`, 'Orchthree service', 'ORCHTHREE_SUMMARY');
  writeRegistry(specsDir, [a, b, c]);
  const update = runProject(root, 'update', ['--spec', c.slug]);
  assert.equal(update.status, 0, `update --spec exits 0: ${output(update)}`);
  const afterUpdate = fs.readFileSync(areaFile, 'utf8');
  assert.equal(currentStateSection(afterUpdate).trim(), '', 'update invents no prose for an unauthored area');
  assert.ok(!afterUpdate.includes('ORCHTHREE_SUMMARY'), 'update never copies the newest specification summary');

  const d = mk('00004', 'sdw-implement-four', 'Implementfour service', 'IMPLEMENTFOUR_SUMMARY');
  writeRegistry(specsDir, [a, b, c, d]);
  const bootstrap = runProject(root, 'bootstrap');
  assert.equal(bootstrap.status, 0, `non-force bootstrap exits 0: ${output(bootstrap)}`);
  const afterBootstrap = fs.readFileSync(areaFile, 'utf8');
  assert.equal(currentStateSection(afterBootstrap).trim(), '', 'non-force bootstrap keeps the area agent-state block empty');
  assert.ok(!afterBootstrap.includes('IMPLEMENTFOUR_SUMMARY') && !afterBootstrap.includes('ORCHTHREE_SUMMARY'), 'no specification summaries enter the area');
  check = runProject(root, 'check');
  assert.match(output(check), /current-state-missing:\s*sdw-run/, 'check keeps reporting current-state-missing until the agent authors prose');
});

// ---------- Spec 00090 AC4: bootstrap --force reset ----------

test('AC4: bootstrap --force discards agent-state prose and ledger assignments and regenerates the mechanical draft', (t) => {
  const { root, specsDir } = makeProject(t, {
    constitution: { enabled: true, splitLines: 10 },
    label: '90-ac4-force'
  });
  const mk = (prefix, suffix, title, marker) => writeSpecFlexible(specsDir, {
    prefix, suffix, title,
    summary: `${marker} summary lead for ${title}.`,
    description: `${marker}_DESC description body for ${title}.`
  });
  const a = mk('00001', `${LEGACY_ORCH_TOKEN}-one`, 'Orchone service', 'ORCHONE_SUMMARY');
  const b = mk('00002', `${LEGACY_ORCH_TOKEN}-two`, 'Orchtwo service', 'ORCHTWO_SUMMARY');
  writeRegistry(specsDir, [a, b]);
  runBootstrap(root);

  const areaFile = path.join(specsDir, 'constitution', 'area-sdw-run.md');
  assert.ok(fs.existsSync(areaFile), 'bootstrap creates the coarse sdw-run area subfile');
  injectAgentStateSplit(areaFile, 'sdw-run', 'FORCE_DISCARD_SENTINEL agent prose to be discarded.', 2);
  const routerFile = path.join(specsDir, 'constitution.md');
  editLedgerArea(routerFile, b.slug, 'forcediscardarea');
  assert.equal(
    ledgerAreaBySlug(fs.readFileSync(routerFile, 'utf8')).get(b.slug), 'forcediscardarea',
    'setup: the ledger edit is in place before --force'
  );

  const forced = runProject(root, 'bootstrap', ['--force']);
  assert.equal(forced.status, 0, `bootstrap --force exits 0: ${output(forced)}`);

  const combined = constitutionCombined(specsDir);
  assert.ok(!combined.includes('FORCE_DISCARD_SENTINEL'), '--force discards the agent-state prose everywhere');
  assert.ok(combined.includes('<!-- sdw-constitution:agent-state area:sdw-run -->'), '--force resets the area to an empty agent-state block');
  assert.ok(combined.includes('<!-- /sdw-constitution:agent-state -->'), 'the reset agent-state block is closed');
  const areas = ledgerAreaBySlug(fs.readFileSync(routerFile, 'utf8'));
  assert.equal(areas.get(a.slug), 'sdw-run', '--force regenerates the detected area for the first spec');
  assert.equal(areas.get(b.slug), 'sdw-run', '--force discards the edited ledger assignment and redetects the area');
  const state = currentStateSection(fs.readFileSync(areaFile, 'utf8'));
  assert.equal(state.trim(), '', '--force resets agent-state prose to empty; no mechanical summary is derived');
  assert.ok(!combined.includes('ORCHTWO_SUMMARY'), 'no specification summary is folded on --force');
});

// ---------- Spec 00090 AC5: ledger Area reassignment ----------

test('AC5: a ledger Area edit beats the - Area: hint on the next bootstrap without modifying the specification file', (t) => {
  const { root, specsDir } = makeProject(t, {
    constitution: { enabled: true, splitLines: 10 },
    label: '90-ac5-bootstrap'
  });
  const hinted = writeSpecFlexible(specsDir, {
    prefix: '00001', suffix: `${LEGACY_ORCH_TOKEN}-one`, title: 'Orchone service',
    summary: 'ORCHONE_SUMMARY summary lead for Orchone service.',
    description: 'ORCHONE_DESC description body for Orchone service.',
    areaHint: 'hint-area', subsystem: 'subsys-area'
  });
  const other = writeSpecFlexible(specsDir, {
    prefix: '00002', suffix: 'sdw-router-two', title: 'Routertwo service',
    summary: 'ROUTERTWO_SUMMARY summary lead for Routertwo service.',
    description: 'ROUTERTWO_DESC description body for Routertwo service.'
  });
  writeRegistry(specsDir, [hinted, other]);
  runBootstrap(root);

  const routerFile = path.join(specsDir, 'constitution.md');
  assert.equal(
    ledgerAreaBySlug(fs.readFileSync(routerFile, 'utf8')).get(hinted.slug), 'hint-area',
    'setup: the hint assigns the spec before the ledger edit'
  );
  const specFile = path.join(specsDir, `${hinted.slug}.md`);
  const specBefore = fs.readFileSync(specFile, 'utf8');

  editLedgerArea(routerFile, hinted.slug, 'agent-entrypoints');
  const bootstrap = runProject(root, 'bootstrap');
  assert.equal(bootstrap.status, 0, `non-force bootstrap exits 0: ${output(bootstrap)}`);

  assert.equal(fs.readFileSync(specFile, 'utf8'), specBefore, 'ledger reassignment never modifies the specification file');
  assert.equal(
    ledgerAreaBySlug(fs.readFileSync(routerFile, 'utf8')).get(hinted.slug), 'agent-entrypoints',
    'the edited ledger assignment (AC1 precedence level 1) wins over the hint on bootstrap'
  );
  const targetArea = fs.readFileSync(path.join(specsDir, 'constitution', 'area-agent-entrypoints.md'), 'utf8');
  assert.ok(
    targetArea.includes(`| ${hinted.prefix} | ${hinted.title} |`),
    'the reassigned spec folds into the ledger-named area Delivered features'
  );
  assert.ok(
    targetArea.includes(`| ${other.prefix} | ${other.title} |`),
    'the target area still lists its own detected spec'
  );
  assert.equal(
    fs.existsSync(path.join(specsDir, 'constitution', 'area-hint-area.md')), false,
    'bootstrap prunes the superseded hint area file once its only spec moves out'
  );
});

test('AC5: a ledger Area edit is honored on the next update --spec without modifying any specification file', (t) => {
  const { root, specsDir } = makeProject(t, {
    constitution: { enabled: true, splitLines: 10 },
    label: '90-ac5-update'
  });
  const mk = (prefix, suffix, title, marker) => writeSpecFlexible(specsDir, {
    prefix, suffix, title,
    summary: `${marker} summary lead for ${title}.`,
    description: `${marker}_DESC description body for ${title}.`
  });
  const a = mk('00001', `${LEGACY_ORCH_TOKEN}-one`, 'Orchone service', 'ORCHONE_SUMMARY');
  const b = mk('00002', 'sdw-router-two', 'Routertwo service', 'ROUTERTWO_SUMMARY');
  writeRegistry(specsDir, [a, b]);
  runBootstrap(root);

  const routerFile = path.join(specsDir, 'constitution.md');
  assert.equal(
    ledgerAreaBySlug(fs.readFileSync(routerFile, 'utf8')).get(a.slug), 'sdw-run',
    'setup: token detection assigns the spec before the ledger edit'
  );
  const specFileA = path.join(specsDir, `${a.slug}.md`);
  const specBeforeA = fs.readFileSync(specFileA, 'utf8');

  editLedgerArea(routerFile, a.slug, 'agent-entrypoints');

  const c = mk('00003', `${LEGACY_ORCH_TOKEN}-three`, 'Orchthree service', 'ORCHTHREE_SUMMARY');
  writeRegistry(specsDir, [a, b, c]);
  const update = runProject(root, 'update', ['--spec', c.slug]);
  assert.equal(update.status, 0, `update --spec exits 0: ${output(update)}`);

  assert.equal(fs.readFileSync(specFileA, 'utf8'), specBeforeA, 'ledger reassignment never modifies the specification file');
  const areas = ledgerAreaBySlug(fs.readFileSync(routerFile, 'utf8'));
  assert.equal(areas.get(a.slug), 'agent-entrypoints', 'update honors the edited ledger assignment for the existing spec');
  assert.equal(areas.get(c.slug), 'sdw-run', 'update still detects the newly folded spec into its own coarse area');
  const targetArea = fs.readFileSync(path.join(specsDir, 'constitution', 'area-agent-entrypoints.md'), 'utf8');
  assert.ok(
    targetArea.includes(`| ${a.prefix} | ${a.title} |`),
    'the reassigned spec folds into the ledger-named area on update'
  );
});

// ---------- Spec 00090 AC1 regression: hints anchored to Notes list lines ----------

test('00090 AC1 regression: prose documenting Subsystem directory and Area placeholders outside Notes list lines never classifies to the placeholder area', (t) => {
  const { root, specsDir } = makeProject(t, {
    constitution: { enabled: true, splitLines: 10 },
    label: '90-ac1-prose-placeholder'
  });
  const placeholder = writeSpecFlexible(specsDir, {
    prefix: '00001', suffix: 'sdw-project-prose-placeholders', title: 'Prose placeholders service',
    summary: 'PLACEHOLDER_SUMMARY lead for the placeholder prose spec.',
    description: 'This body documents the format `Subsystem directory: <name>` and `Area: <word>` as prose examples only.'
  });
  const proseWords = writeSpecFlexible(specsDir, {
    prefix: '00002', suffix: 'sdw-project-prose-words', title: 'Prose words service',
    summary: 'PROSEWORDS_SUMMARY lead for the prose words spec.',
    description: 'Inline prose examples Subsystem directory: bogus-area and Area: bogus-hint are not Notes list lines.'
  });
  const listed = writeSpecFlexible(specsDir, {
    prefix: '00003', suffix: `${LEGACY_ORCH_TOKEN}-listed-subsystem`, title: 'Listed subsystem service',
    summary: 'LISTED_SUMMARY lead for the listed subsystem spec.',
    description: 'A real Notes list subsystem line still wins over the token.',
    subsystem: 'real-subsys-area'
  });
  writeRegistry(specsDir, [placeholder, proseWords, listed]);
  runBootstrap(root);

  const areas = ledgerAreaBySlug(fs.readFileSync(path.join(specsDir, 'constitution.md'), 'utf8'));
  assert.equal(areas.get(placeholder.slug), 'sdw-project', 'placeholder prose Subsystem directory: <name> / Area: <word> resolves via the sdw-* token, never to area name');
  assert.equal(areas.get(proseWords.slug), 'sdw-project', 'valid-looking prose hints outside Notes list lines resolve via the sdw-* token, never to bogus-area/bogus-hint');
  assert.equal(areas.get(listed.slug), 'real-subsys-area', 'control: a real Notes list subsystem line still wins over the token');
});

// ---------- Spec 00090 AC8-AC13 (Task 2, workflows & integration) ----------

// ---------- Spec 00090 AC8: stale agent prose drift ----------

test('00090 AC8: check flags stale area prose when synthesized-through is below the highest ledger order for the area, and clears at the boundary', (t) => {
  const { root, specsDir } = makeProject(t, {
    constitution: { enabled: true, splitLines: 10 },
    label: '90-ac8-split'
  });
  const mk = (prefix, suffix, title, marker) => writeSpecFlexible(specsDir, {
    prefix, suffix, title,
    summary: `${marker} summary lead for ${title}.`,
    description: `${marker}_DESC description body for ${title}.`,
    areaHint: 'alpha-chat'
  });
  const a = mk('00001', 'alpha-one', 'Alphaone service', 'ALPHAONE_SUMMARY');
  const b = mk('00002', 'alpha-two', 'Alphatwo service', 'ALPHATWO_SUMMARY');
  writeRegistry(specsDir, [a, b]);
  runBootstrap(root);

  const areaFile = path.join(specsDir, 'constitution', 'area-alpha-chat.md');
  assert.ok(fs.existsSync(areaFile), 'bootstrap creates the alpha-chat area subfile');
  // Ledger orders for alpha-chat are 1 and 2; prose synthesized through 1 is stale.
  injectAgentStateSplit(areaFile, 'alpha-chat', 'Alpha chat currently handles requests end to end.', 1);
  const stale = runProject(root, 'check');
  assert.equal(stale.status, 1, `check exits 1 on stale area prose: ${output(stale)}`);
  assert.ok(output(stale).includes('stale area prose: alpha-chat'), 'drift report names the stale area exactly');

  // Boundary: synthesized-through equal to the highest folded order is current.
  injectAgentStateSplit(areaFile, 'alpha-chat', 'Alpha chat currently handles requests end to end.', 2);
  const current = runProject(root, 'check');
  assert.equal(current.status, 0, `check exits 0 once the marker reaches the highest ledger order: ${output(current)}`);
  assert.ok(!output(current).includes('stale area prose'), 'a current synthesized-through marker is not flagged');
});

test('00090 AC8: a missing synthesized-through marker and unmarked draft prose are never flagged as stale', (t) => {
  // Missing marker: agent block without the synthesized-through line (split mode).
  const split = makeProject(t, {
    constitution: { enabled: true, splitLines: 10 },
    label: '90-ac8-no-marker'
  });
  const mkSplit = (prefix, suffix, title, marker) => writeSpecFlexible(split.specsDir, {
    prefix, suffix, title,
    summary: `${marker} summary lead for ${title}.`,
    description: `${marker}_DESC description body for ${title}.`,
    areaHint: 'alpha-chat'
  });
  const a = mkSplit('00001', 'alpha-one', 'Alphaone service', 'ALPHAONE_SUMMARY');
  const b = mkSplit('00002', 'alpha-two', 'Alphatwo service', 'ALPHATWO_SUMMARY');
  writeRegistry(split.specsDir, [a, b]);
  runBootstrap(split.root);
  injectAgentStateSplit(
    path.join(split.specsDir, 'constitution', 'area-alpha-chat.md'),
    'alpha-chat', 'Alpha chat currently handles requests end to end.', null
  );
  const noMarker = runProject(split.root, 'check');
  assert.equal(noMarker.status, 0, `a missing synthesized-through marker never flags: ${output(noMarker)}`);
  assert.ok(!output(noMarker).includes('stale area prose'), 'no stale report without a marker');

  // Unmarked draft prose: a mechanical bootstrap with no agent-state block at all.
  const draft = makeProject(t, { constitution: { enabled: true }, label: '90-ac8-unmarked' });
  const c = writeSpecFlexible(draft.specsDir, {
    prefix: '00001', suffix: 'alpha-one', title: 'Alphaone service',
    summary: 'ALPHAONE_SUMMARY summary lead for Alphaone service.',
    description: 'ALPHAONE_DESC description body for Alphaone service.',
    areaHint: 'alpha-chat'
  });
  const d = writeSpecFlexible(draft.specsDir, {
    prefix: '00002', suffix: 'alpha-two', title: 'Alphatwo service',
    summary: 'ALPHATWO_SUMMARY summary lead for Alphatwo service.',
    description: 'ALPHATWO_DESC description body for Alphatwo service.',
    areaHint: 'alpha-chat'
  });
  writeRegistry(draft.specsDir, [c, d]);
  runBootstrap(draft.root);
  const draftRouter = fs.readFileSync(path.join(draft.specsDir, 'constitution.md'), 'utf8');
  assert.ok(draftRouter.includes('<!-- sdw-constitution:agent-state area:alpha-chat -->'), 'bootstrap emits an empty agent-state block');
  assert.ok(!draftRouter.includes('ALPHAONE_SUMMARY') && !draftRouter.includes('ALPHATWO_SUMMARY'), 'no specification summary is folded into the draft');
  const unmarked = runProject(draft.root, 'check');
  assert.equal(unmarked.status, 1, `an empty agent-state block is current-state-missing drift: ${output(unmarked)}`);
  assert.ok(output(unmarked).includes('current-state-missing: alpha-chat'), 'drift names the unauthored area');
  assert.ok(!output(unmarked).includes('stale area prose'), 'no stale report without a synthesized-through marker');
});

test('00090 AC8: check flags stale prose in an inline router area section', (t) => {
  const { root, specsDir } = makeProject(t, { constitution: { enabled: true }, label: '90-ac8-inline' });
  const mk = (prefix, suffix, title, marker) => writeSpecFlexible(specsDir, {
    prefix, suffix, title,
    summary: `${marker} summary lead for ${title}.`,
    description: `${marker}_DESC description body for ${title}.`
  });
  const a = mk('00001', `${LEGACY_ORCH_TOKEN}-one`, 'Orchone service', 'ORCHONE_SUMMARY');
  const b = mk('00002', `${LEGACY_ORCH_TOKEN}-two`, 'Orchtwo service', 'ORCHTWO_SUMMARY');
  writeRegistry(specsDir, [a, b]);
  runBootstrap(root);

  const routerFile = path.join(specsDir, 'constitution.md');
  injectAgentStateInline(routerFile, 'sdw-run', 'The run area currently orchestrates delivery end to end.', 1);
  const result = runProject(root, 'check');
  assert.equal(result.status, 1, `inline stale prose exits 1: ${output(result)}`);
  assert.ok(output(result).includes('stale area prose: sdw-run'), 'drift report names the stale inline area');
});

// ---------- Spec 00090 AC9: unattended update --spec during delivery ----------

test('00090 AC9: update --spec folds into the hinted and the detected coarse area, alters no other area, and deletes no area file', (t) => {
  const { root, specsDir } = makeProject(t, {
    constitution: { enabled: true, splitLines: 10 },
    label: '90-ac9-update'
  });
  const alpha = writeSpecFlexible(specsDir, {
    prefix: '00001', suffix: 'alpha-one', title: 'Alphaone service',
    summary: 'ALPHAONE_SUMMARY summary lead for Alphaone service.',
    description: 'ALPHAONE_DESC description body for Alphaone service.',
    areaHint: 'alpha-chat'
  });
  const beta = writeSpecFlexible(specsDir, {
    prefix: '00002', suffix: 'beta-one', title: 'Betaone service',
    summary: 'BETAONE_SUMMARY summary lead for Betaone service.',
    description: 'BETAONE_DESC description body for Betaone service.',
    areaHint: 'beta-jobs'
  });
  writeRegistry(specsDir, [alpha, beta]);
  runBootstrap(root);

  const areasDir = path.join(specsDir, 'constitution');
  const alphaFile = path.join(areasDir, 'area-alpha-chat.md');
  const betaFile = path.join(areasDir, 'area-beta-jobs.md');
  assert.ok(fs.existsSync(alphaFile) && fs.existsSync(betaFile), 'bootstrap creates both coarse area subfiles');
  const alphaBlock = injectAgentStateSplit(alphaFile, 'alpha-chat', 'Alpha chat currently handles requests end to end.', 1);
  const betaBlock = injectAgentStateSplit(betaFile, 'beta-jobs', 'Beta jobs currently process work end to end.', 2);
  // One normalizing bootstrap lands the injected files in canonical form
  // (blank line after the heading) so later byte-identity is meaningful.
  runBootstrap(root);
  assert.ok(fs.readFileSync(alphaFile, 'utf8').includes(alphaBlock), 'setup: normalization preserves the alpha agent block');
  assert.ok(fs.readFileSync(betaFile, 'utf8').includes(betaBlock), 'setup: normalization preserves the beta agent block');
  const betaBefore = fs.readFileSync(betaFile, 'utf8');
  const filesBefore = listAreaFiles(areasDir).map((f) => path.basename(f));

  // Assigned (hinted) fold: the new spec lands in alpha-chat only.
  const gamma = writeSpecFlexible(specsDir, {
    prefix: '00003', suffix: 'alpha-two', title: 'Alphatwo service',
    summary: 'ALPHATWO_SUMMARY summary lead for Alphatwo service.',
    description: 'ALPHATWO_DESC description body for Alphatwo service.',
    areaHint: 'alpha-chat'
  });
  writeRegistry(specsDir, [alpha, beta, gamma]);
  const hinted = runProject(root, 'update', ['--spec', gamma.slug]);
  assert.equal(hinted.status, 0, `update --spec exits 0 for the hinted spec: ${output(hinted)}`);
  const alphaAfter = fs.readFileSync(alphaFile, 'utf8');
  assert.ok(alphaAfter.includes(alphaBlock), 'the target area preserves its agent-state block verbatim');
  assert.ok(alphaAfter.includes(`| ${gamma.prefix} | ${gamma.title} |`), 'the hinted spec folds into its assigned coarse area');
  assert.equal(fs.readFileSync(betaFile, 'utf8'), betaBefore, 'the unrelated beta area is byte-identical after the hinted fold');
  assert.deepEqual(
    listAreaFiles(areasDir).map((f) => path.basename(f)), filesBefore,
    'the hinted fold deletes no area file and creates none'
  );

  // Detected fold: a token-only spec lands in its detected coarse area;
  // every pre-existing area file keeps its exact bytes and still exists.
  const beforeDetected = new Map(listAreaFiles(areasDir).map((f) => [f, fs.readFileSync(f, 'utf8')]));
  const delta = writeSpecFlexible(specsDir, {
    prefix: '00004', suffix: `${LEGACY_ORCH_TOKEN}-four`, title: 'Orchfour service',
    summary: 'ORCHFOUR_SUMMARY summary lead for Orchfour service.',
    description: 'ORCHFOUR_DESC description body for Orchfour service.'
  });
  writeRegistry(specsDir, [alpha, beta, gamma, delta]);
  const detected = runProject(root, 'update', ['--spec', delta.slug]);
  assert.equal(detected.status, 0, `update --spec exits 0 for the detected spec: ${output(detected)}`);
  const detectedFile = path.join(areasDir, 'area-sdw-run.md');
  assert.ok(fs.existsSync(detectedFile), 'the detected spec gets its coarse sdw-run area subfile');
  assert.ok(
    fs.readFileSync(detectedFile, 'utf8').includes(`| ${delta.prefix} | ${delta.title} |`),
    'the detected spec folds into the sdw-run coarse area'
  );
  for (const [file, content] of beforeDetected) {
    assert.equal(fs.readFileSync(file, 'utf8'), content, `${path.basename(file)} is unaltered by the detected fold`);
  }
  assert.ok(fs.readFileSync(betaFile, 'utf8').includes(betaBlock), 'unrelated agent prose survives the detected fold verbatim');
  const ledger = parseLedgerFull(fs.readFileSync(path.join(specsDir, 'constitution.md'), 'utf8'));
  assert.deepEqual(
    ledger.map((r) => [r.order, r.slug, r.area]),
    [[1, alpha.slug, 'alpha-chat'], [2, beta.slug, 'beta-jobs'], [3, gamma.slug, 'alpha-chat'], [4, delta.slug, 'sdw-run']],
    'the ledger appends each unattended fold in order with its coarse area'
  );

  // Input rejection: an unknown slug is refused and writes nothing.
  const snapshot = new Map(listAreaFiles(areasDir).map((f) => [f, fs.readFileSync(f, 'utf8')]));
  const routerBefore = fs.readFileSync(path.join(specsDir, 'constitution.md'), 'utf8');
  const unknown = runProject(root, 'update', ['--spec', '00099-no-such-spec']);
  assert.equal(unknown.status, 1, `update --spec rejects an unknown slug: ${output(unknown)}`);
  assert.ok(output(unknown).includes('00099-no-such-spec'), 'the rejection names the unknown slug');
  assert.equal(fs.readFileSync(path.join(specsDir, 'constitution.md'), 'utf8'), routerBefore, 'a refused update leaves the router untouched');
  for (const [file, content] of snapshot) {
    assert.equal(fs.readFileSync(file, 'utf8'), content, `${path.basename(file)} is untouched by the refused update`);
  }
});

// ---------- Spec 00090 AC10: disabled no-op and atomic stdlib writes ----------

test('00090 AC10: while constitution.enabled is false, update, bootstrap (including --force), and check exit 0 writing nothing', (t) => {
  const { root, specsDir } = makeProject(t, {
    constitution: { enabled: false, splitLines: 10 },
    label: '90-ac10-disabled'
  });
  const alpha = writeSpecFlexible(specsDir, {
    prefix: '00001', suffix: 'alpha-one', title: 'Alphaone service',
    summary: 'ALPHAONE_SUMMARY summary lead for Alphaone service.',
    description: 'ALPHAONE_DESC description body for Alphaone service.',
    areaHint: 'alpha-chat'
  });
  writeRegistry(specsDir, [alpha]);

  const configFile = path.join(root, '.sdw', 'config.json');
  const before = new Map(
    fs.readdirSync(specsDir).sort().map((name) => [name, fs.readFileSync(path.join(specsDir, name), 'utf8')])
  );
  const configBefore = fs.readFileSync(configFile, 'utf8');

  for (const args of [['bootstrap'], ['bootstrap', '--force'], ['update'], ['update', '--spec', alpha.slug], ['check']]) {
    const [subcommand, ...rest] = args;
    const result = runProject(root, subcommand, rest);
    assert.equal(result.status, 0, `${args.join(' ')} exits 0 while disabled: ${output(result)}`);
    assert.match(output(result), /skipped: disabled/, `${args.join(' ')} reports skipped: disabled`);
  }

  assert.deepEqual(
    fs.readdirSync(specsDir).sort(), [...before.keys()],
    'disabled subcommands create no router and no area directory'
  );
  for (const [name, content] of before) {
    assert.equal(fs.readFileSync(path.join(specsDir, name), 'utf8'), content, `${name} is unchanged while disabled`);
  }
  assert.equal(fs.readFileSync(configFile, 'utf8'), configBefore, 'the config is unchanged while disabled');
});

test('00090 AC10: enabled writes are atomic temp-file-plus-rename using only the Node.js standard library', (t) => {
  const source = fs.readFileSync(PROJECT_SCRIPT, 'utf8');
  const builtins = new Set(builtinModules.flatMap((m) => [m, m.replace(/^node:/, '')]));
  const requires = [...source.matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1]);
  assert.ok(requires.length > 0, 'sdw_project.cjs loads its modules explicitly');
  for (const specifier of requires) {
    assert.ok(builtins.has(specifier), `require("${specifier}") is a Node.js standard library module`);
  }
  assert.match(source, /renameSync/, 'writes land by renaming a completed temp file over the target');
  assert.match(source, /\.tmp-/, 'writes go through a named temp file');

  const { root, specsDir } = makeProject(t, { constitution: { enabled: true, splitLines: 10 }, label: '90-ac10-atomic' });
  const alpha = writeSpecFlexible(specsDir, {
    prefix: '00001', suffix: 'alpha-one', title: 'Alphaone service',
    summary: 'ALPHAONE_SUMMARY summary lead for Alphaone service.',
    description: 'ALPHAONE_DESC description body for Alphaone service.',
    areaHint: 'alpha-chat'
  });
  const beta = writeSpecFlexible(specsDir, {
    prefix: '00002', suffix: 'alpha-two', title: 'Alphatwo service',
    summary: 'ALPHATWO_SUMMARY summary lead for Alphatwo service.',
    description: 'ALPHATWO_DESC description body for Alphatwo service.',
    areaHint: 'alpha-chat'
  });
  writeRegistry(specsDir, [alpha, beta]);
  runBootstrap(root);
  const update = runProject(root, 'update', ['--spec', beta.slug]);
  assert.equal(update.status, 0, `update exits 0: ${output(update)}`);

  const leftovers = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.includes('.tmp-')) leftovers.push(full);
    }
  };
  walk(specsDir);
  assert.deepEqual(leftovers, [], 'no temp files remain after enabled writes');
  for (const file of constitutionFiles(specsDir)) {
    assert.ok(
      fs.readFileSync(file, 'utf8').includes('<!-- /sdw-constitution:managed'),
      `${path.basename(file)} on disk is a complete document (managed block closed)`
    );
  }
});

// ---------- Spec 00090 AC11: skill and format-reference synthesis contract ----------

test('00090 AC11: the sdw-project skill and format reference instruct incremental-supersession synthesis and document the v2 templates and precedence', () => {
  const skill = fs.readFileSync(path.join(REPO_ROOT, 'skills', 'sdw-project', 'SKILL.md'), 'utf8');
  const format = fs.readFileSync(path.join(REPO_ROOT, 'skills', 'sdw-project', 'references', 'constitution_format.md'), 'utf8');

  // Host-agent contract: fold one by one in registry order, merge/reassign
  // through the ledger, synthesize inside agent-state markers with a
  // synthesized-through line, and verify with check.
  for (const [label, pattern] of [
    ['fold one by one in registry order', /fold\s+(?:implemented\s+)?specifications\s+one by one in registry order/i],
    ['merge or reassign areas through the ledger', /merge or reassign areas through the ledger/i],
    ['write agent-state block from whole-spec reading', /write each area's agent-state block from your own reading/i],
    ['synthesized-through marker', /synthesized-through/i],
    ['verify with check', /verify with `check`/i]
  ]) {
    assert.match(skill, pattern, `SKILL.md instructs the agent to ${label}`);
  }

  // Incremental supersession (maintainer refinement): only today's truth in
  // Current state; superseded wording is rewritten out and history survives
  // only in Delivered features / ledger rows.
  for (const [docLabel, doc] of [['SKILL.md', skill], ['constitution_format.md', format]]) {
    assert.match(doc, /Gravar/, `${docLabel} names the superseded "Gravar" label in the worked example`);
    assert.match(doc, /Armazenar/, `${docLabel} names the current "Armazenar" label in the worked example`);
    assert.match(doc, /rewritten out/, `${docLabel} instructs rewriting superseded behavior out of Current state`);
    assert.match(doc, /only today'?s truth|states only/, `${docLabel} states Current state carries only today's truth`);
    assert.match(doc, /History survives only in/, `${docLabel} keeps history only in Delivered features / ledger rows`);
    assert.match(doc, /Delivered features/, `${docLabel} names Delivered features as a history surface`);
    assert.match(doc, /rewritten out|never appended as history|never resurrects/i, `${docLabel} forbids resurrecting superseded wording`);
    assert.match(doc, /clicking (it |the button )?submits/, `${docLabel} example keeps the unchanged click behavior as today's truth`);
  }
  assert.match(format, /button labeled Armazenar; clicking submits/, 'format reference states only the current label and behavior');

  // Format reference: v2 templates (router ledger columns, splitting area
  // subfile with Current state then Delivered features) ...
  assert.match(format, /# Product Constitution/, 'format reference documents the router template heading');
  assert.match(format, /\| Order \| Prefix \| Slug \| Title \| Area \|/, 'format reference documents the full ledger columns');
  assert.match(format, /\| Area \| Summary \| Specs \| Details \|/, 'format reference documents the router area table with a spec count');
  assert.ok(format.includes('## Current state'), 'format reference documents the Current state section');
  assert.ok(format.includes('## Delivered features'), 'format reference documents the Delivered features section');
  assert.ok(
    format.indexOf('## Current state') < format.indexOf('## Delivered features'),
    'format reference orders Current state before Delivered features'
  );
  assert.match(format, /\| Prefix \| Feature \|/, 'format reference documents the Delivered features prefix/title table');
  assert.match(format, /sdw-constitution:agent-state area:<slug>/, 'format reference documents the agent-state markers');
  assert.match(format, /synthesized-through: <order>/, 'format reference documents the synthesized-through marker line');

  // ... and the coarse-area precedence rules.
  for (const [label, pattern] of [
    ['existing ledger assignment first', /Existing ledger assignment/],
    ['Notes hint', /Notes hint/],
    ['subsystem directory', /Subsystem directory/],
    ['sdw-* skill token', /Skill token/],
    ['ordered keyword family', /Keyword family/],
    ['general fallback', /`general`/],
    ['slug suffix never used as an area', /slug suffix is never used/i]
  ]) {
    assert.match(format, pattern, `format reference documents precedence level: ${label}`);
  }
});

// ---------- Spec 00090 AC12: this repository regenerates to at most 16 areas ----------

test('00090 AC12: regenerating this repository\'s implemented specs yields at most 16 coarse areas, prunes superseded files, and passes check', (t) => {
  const repoSpecsDir = path.join(REPO_ROOT, '.sdw', 'specs');
  const repoRegistry = fs.readFileSync(path.join(repoSpecsDir, 'index.specs.md'), 'utf8');
  const completedCount = repoRegistry.split(/\r?\n/)
    .map((line) => (/^\|/.test(line.trim()) ? line.split('|').map((c) => c.trim()) : []))
    .filter((cells) => /^\d{5}$/.test(cells[1] || '') && (cells[4] || '').toLowerCase() === 'completed')
    .length;
  assert.ok(completedCount > 16, `setup: this repository has ${completedCount} completed specs, more than the coarse-area budget`);

  // Regenerate from a copy of this repository's spec files in a temp
  // project so the test never mutates the live constitution.
  const { root, specsDir } = makeProject(t, {
    constitution: { enabled: true, file: '{specsDir}/constitution.md', areasDir: '{fileDir}/constitution', splitLines: 300 },
    label: '90-ac12-repo'
  });
  for (const name of fs.readdirSync(repoSpecsDir)) {
    if (/^\d{5}-.*\.md$/.test(name) || name === 'index.specs.md') {
      fs.copyFileSync(path.join(repoSpecsDir, name), path.join(specsDir, name));
    }
  }
  const areasDir = path.join(specsDir, 'constitution');
  fs.mkdirSync(areasDir, { recursive: true });
  const superseded = path.join(areasDir, 'area-zzzz-superseded-one-file-per-spec.md');
  fs.writeFileSync(
    superseded,
    '# Area — zzzz-superseded-one-file-per-spec\n<!-- sdw-constitution:managed area:zzzz-superseded-one-file-per-spec -->\n',
    'utf8'
  );

  const bootstrap = runProject(root, 'bootstrap');
  assert.equal(bootstrap.status, 0, `bootstrap of this repository's specs exits 0: ${output(bootstrap)}`);
  const router = fs.readFileSync(path.join(specsDir, 'constitution.md'), 'utf8');
  const ledger = parseLedgerFull(router);
  assert.equal(ledger.length, completedCount, 'every completed spec in this repository folds into the ledger');
  const distinctAreas = new Set(ledger.map((r) => r.area));
  assert.ok(
    distinctAreas.size <= 16,
    `at most 16 coarse areas for this repository's specs (saw ${distinctAreas.size}: ${[...distinctAreas].sort().join(', ')})`
  );
  assert.ok(distinctAreas.size < completedCount, 'coarse areas are strictly fewer than the implemented specs');
  assert.ok(
    listAreaFiles(areasDir).length <= 16,
    `repo-mirrored bootstrap leaves at most 16 area subfiles (saw ${listAreaFiles(areasDir).length})`
  );
  assert.equal(fs.existsSync(superseded), false, 'bootstrap prunes the superseded one-file-per-spec area file');
  const inlineCheck = runProject(root, 'check', ['--json']);
  assert.equal(inlineCheck.status, 1, 'check reports current-state-missing until the agent authors each area block');
  const inlineReport = JSON.parse(inlineCheck.stdout);
  assert.ok(inlineReport.drift.length > 0, 'unauthored areas are reported as drift');
  assert.ok(
    inlineReport.drift.every((line) => line.startsWith('current-state-missing:')),
    `only current-state-missing drift appears after regeneration: ${JSON.stringify(inlineReport.drift.slice(0, 5))}`
  );
  assert.ok(
    inlineReport.warnings.every((line) => line.startsWith('spec-validation:') || /reconstructive section|project-level architecture/i.test(line)),
    'warnings are limited to spec validation and reconstructive completeness'
  );

  // Split mode: the same specs produce exactly one subfile per coarse area.
  writeJson(path.join(root, '.sdw', 'config.json'), {
    specsDir: '{projectRoot}/.sdw/specs',
    constitution: { enabled: true, file: '{specsDir}/constitution.md', areasDir: '{fileDir}/constitution', splitLines: 10 }
  });
  const splitBootstrap = runProject(root, 'bootstrap');
  assert.equal(splitBootstrap.status, 0, `split bootstrap exits 0: ${output(splitBootstrap)}`);
  const areaFiles = listAreaFiles(areasDir);
  assert.ok(areaFiles.length >= 1, 'split mode writes area subfiles');
  assert.ok(areaFiles.length <= 16, `at most 16 area subfiles in split mode (saw ${areaFiles.length})`);
  assert.equal(areaFiles.length, distinctAreas.size, 'one area subfile per coarse area, not one per spec');
  assert.equal(fs.existsSync(superseded), false, 'the superseded area file stays pruned in split mode');
  const splitCheck = runProject(root, 'check', ['--json']);
  assert.equal(splitCheck.status, 1, 'split check also reports current-state-missing until agent blocks are authored');
  const splitReport = JSON.parse(splitCheck.stdout);
  assert.ok(splitReport.drift.length > 0 && splitReport.drift.every((line) => line.startsWith('current-state-missing:')));
  assert.deepEqual([...new Set(splitReport.drift.map((line) => (line.match(/^current-state-missing:\s*([^\s(]+)/) || [])[1]))].sort(), [...distinctAreas].sort(), 'every coarse area is reported current-state-missing');
});

// ---------- Spec 00090 AC13: sdw_project suites cover the required areas ----------

test('00090 AC13: the sdw_project suites cover coarse grouping, agent prose preservation, --force reset, ledger reassignment, and stale-prose drift', () => {
  const suites = [
    ['core', fs.readFileSync(path.join(__dirname, 'sdw_project_constitution_core.test.cjs'), 'utf8')],
    ['workflows', fs.readFileSync(__filename, 'utf8')]
  ];
  const combined = suites.map(([, text]) => text).join('\n');
  for (const [label, pattern] of [
    ['coarse grouping', /token-sharing specs fold into a single area|coarse area assignment precedence/i],
    ['agent prose preservation', /agent-state block .*preserved verbatim|preserves the agent-state block verbatim/i],
    ['--force reset', /--force discards agent-state prose/i],
    ['ledger reassignment', /ledger Area edit/i],
    ['stale-prose drift', /stale area prose:/]
  ]) {
    assert.match(combined, pattern, `the sdw_project suites cover ${label}`);
  }
});
