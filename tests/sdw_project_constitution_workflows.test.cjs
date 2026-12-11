'use strict';

// Spec 00089 (Task 2, workflows & integration) AC9-AC15: unchanged-skip
// reporting, the sdw-ship-pr delivery hook and dirty-commit inclusion,
// sdw-batch delegation without batch-specific logic, sdw-project check
// drift reporting, sdw-router/sdw-rules wiring, the non-blocking failure
// policy, and atomic standard-library-only writes. Tests drive the public
// CLIs and exported entry points as black boxes against temporary
// projects; no production code is touched here. Behavior Task 2 has not
// implemented yet is expected to fail red for that reason.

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

# Specification — ${title}

## Summary

${token} delivers its behavior through the ${area} subsystem.

## Description

The ${area} subsystem handles ${token} requests end to end.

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
