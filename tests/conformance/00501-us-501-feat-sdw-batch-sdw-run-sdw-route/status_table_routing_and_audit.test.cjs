'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const REPO_ROOT = path.resolve(__dirname, '../../..');
const sdwRouter = require(path.join(REPO_ROOT, 'skills/sdw-router/scripts/sdw_router.cjs'));
const sdwRules = require(path.join(REPO_ROOT, 'skills/sdw-rules/scripts/sdw_rules.cjs'));

const ROUTER_CLI = path.join(REPO_ROOT, 'skills/sdw-router/scripts/sdw_router.cjs');
const RULES_CLI = path.join(REPO_ROOT, 'skills/sdw-rules/scripts/sdw_rules.cjs');

const ROOT_DOC_REF_RE = /\bsdw-run-status-table\.md\b|\b(?:AGENTS|GLOSSARY|README|FEATURES)\.md\b/i;

function cleanNodeEnv() {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  return env;
}

function runNodeJson(scriptPath, args) {
  const stdout = execFileSync(process.execPath, [scriptPath, ...args], {
    cwd: REPO_ROOT,
    env: cleanNodeEnv(),
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe']
  });
  return JSON.parse(stdout);
}

function makeTempDir(t, prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function makeValidSkillFixture(root, name, lines = []) {
  const dir = path.join(root, 'skills', name);
  fs.mkdirSync(dir, { recursive: true });
  const content = [
    '---',
    `name: ${name}`,
    `description: Fixture skill ${name} for audit verification`,
    '---',
    `# ${name}`,
    `> When this skill is loaded, output "${name} loaded."`,
    'Follow sdw-rules before acting.',
    '1. Check fixture state via `node skills/fixture/scripts/check.cjs`.',
    '   - Done when: command exits 0.',
    '   Never silently skip a failure or invalid input.',
    ...lines,
    ''
  ].join('\n');
  fs.writeFileSync(path.join(dir, 'SKILL.md'), content, 'utf8');
  return path.join(dir, 'SKILL.md');
}

function makeActiveStateRoot(t) {
  const tmpRoot = makeTempDir(t, 'sdw-501-active-');
  const stateDir = path.join(tmpRoot, '.sdw', 'state');
  fs.mkdirSync(stateDir, { recursive: true });
  fs.writeFileSync(
    path.join(tmpRoot, '.sdw', 'config.json'),
    JSON.stringify({ scmProvider: 'none' }, null, 2),
    'utf8'
  );
  fs.writeFileSync(
    path.join(stateDir, 'batch-1798417909241.json'),
    JSON.stringify({
      batchId: '1798417909241',
      status: 'in_progress',
      currentIndex: 0,
      queue: [
        {
          index: 0,
          slug: '00501-us-501-feat-sdw-batch-sdw-run-sdw-route',
          status: 'in_progress',
          runId: 'run-1798417909241'
        }
      ]
    }, null, 2),
    'utf8'
  );
  fs.writeFileSync(
    path.join(stateDir, 'run-1798417909241.state.json'),
    JSON.stringify({
      runId: 'run-1798417909241',
      status: 'in_progress',
      currentStep: 4
    }, null, 2),
    'utf8'
  );
  return tmpRoot;
}

test('AC4 / NS4: sdw-router preserves routing to sdw-monitor for explicit --once, --watch, and --until prompts', (t) => {
  const repoSkills = sdwRouter.scanSkills({ root: REPO_ROOT, homeDir: null });
  const activeRoot = makeActiveStateRoot(t);
  assert.equal(sdwRouter.isRunOrBatchActive({ root: activeRoot }), true, 'fixture must represent active batch/run state');

  const monitorPrompts = [
    'sdw-monitor --once',
    'sdw-monitor --watch',
    'sdw-monitor --until run_finished',
    '/sdw-monitor --once',
    '@sdw-monitor --watch --interval 5',
    '/sdw-monitor --until batch_finished',
    'sdw-monitor --once --json',
    'sdw-monitor --watch --ndjson --interval 5',
    'sdw-monitor --until run_paused --timeout-ms 5000',
    'sdw-monitor --once status progress of active sdw-batch',
    'sdw-monitor --watch status progress of active sdw-run',
    'sdw-monitor --until batch_finished status progress of active sdw-batch',
    'check status progress with /sdw-monitor --watch'
  ];

  for (const prompt of monitorPrompts) {
    const res = sdwRouter.routePrompt(prompt, { root: activeRoot, skills: repoSkills, homeDir: null });
    assert.equal(res.matched, true, `expected match for "${prompt}"`);
    assert.equal(res.targetSkill, 'sdw-monitor', `expected sdw-monitor for "${prompt}", got ${res.targetSkill}`);
    assert.equal(res.isAmbiguous, false, `expected unambiguous route for "${prompt}"`);
    assert.equal(Boolean(res.hasError), false, `expected no error for "${prompt}": ${res.error || ''}`);
  }

  for (const cliPrompt of ['sdw-monitor --once', 'sdw-monitor --watch', 'sdw-monitor --until run_finished']) {
    const cliRes = runNodeJson(ROUTER_CLI, ['route', cliPrompt, '--json']);
    assert.equal(cliRes.matched, true, `CLI must match "${cliPrompt}"`);
    assert.equal(cliRes.targetSkill, 'sdw-monitor', `CLI must route "${cliPrompt}" to sdw-monitor`);
    assert.equal(cliRes.isAmbiguous, false, `CLI must not treat "${cliPrompt}" as ambiguous`);
  }
});

test('AC4 / NS4: sdw-router docs preserve sdw-monitor --once, --watch, and --until contract', () => {
  const routerSkillMd = fs.readFileSync(path.join(REPO_ROOT, 'skills/sdw-router/SKILL.md'), 'utf8');
  const routingTable = fs.readFileSync(path.join(REPO_ROOT, 'skills/sdw-router/references/routing_table.md'), 'utf8');
  const monitorSkillMd = fs.readFileSync(path.join(REPO_ROOT, 'skills/sdw-monitor/SKILL.md'), 'utf8');

  for (const flag of ['--once', '--watch', '--until']) {
    assert.ok(monitorSkillMd.includes(flag), `consumer sdw-monitor/SKILL.md must define ${flag}`);
    assert.ok(routerSkillMd.includes(flag), `sdw-router/SKILL.md must preserve ${flag} routing`);
  }

  const monitorSectionMatch = routingTable.match(/### Skill:\s*`sdw-monitor`[\s\S]*?(?=\n### Skill:|\n---\s*\n|\n## )/);
  assert.ok(monitorSectionMatch, 'routing_table.md must keep the ### Skill: `sdw-monitor` section');
  const monitorSection = monitorSectionMatch[0];
  for (const flag of ['--once', '--watch', '--until']) {
    assert.ok(monitorSection.includes(flag), `routing_table.md sdw-monitor section must preserve ${flag}`);
  }
  assert.match(routerSkillMd, /`sdw-monitor`|\.\.\/sdw-monitor\/SKILL\.md/, 'sdw-router/SKILL.md must route to sdw-monitor');
});

test('AC5 / INV1 / NS5: status_table.md references and SKILL.md files exist, cross-reference cleanly, and never reference root files', () => {
  const files = [
    'skills/sdw-batch/SKILL.md',
    'skills/sdw-batch/references/status_table.md',
    'skills/sdw-run/SKILL.md',
    'skills/sdw-run/references/status_table.md',
    'skills/sdw-router/SKILL.md',
    'skills/sdw-router/references/routing_table.md'
  ];

  const contents = new Map();
  for (const rel of files) {
    const abs = path.join(REPO_ROOT, rel);
    assert.equal(fs.existsSync(abs), true, `required product skill file must exist: ${rel}`);
    const text = fs.readFileSync(abs, 'utf8');
    assert.ok(text.trim().length > 0, `required product skill file must be non-empty: ${rel}`);
    contents.set(rel, text);
  }

  // Cross-references: Tier 1 SKILL.md -> Tier 2 status_table.md, and batch -> run single source of truth.
  assert.match(
    contents.get('skills/sdw-batch/SKILL.md'),
    /references\/status_table\.md/,
    'skills/sdw-batch/SKILL.md must link to references/status_table.md'
  );
  assert.match(
    contents.get('skills/sdw-run/SKILL.md'),
    /references\/status_table\.md/,
    'skills/sdw-run/SKILL.md must link to references/status_table.md'
  );
  assert.match(
    contents.get('skills/sdw-batch/references/status_table.md'),
    /\.\.\/\.\.\/sdw-run\/references\/status_table\.md/,
    'skills/sdw-batch/references/status_table.md must reference ../../sdw-run/references/status_table.md'
  );
  for (const skillMd of ['skills/sdw-batch/SKILL.md', 'skills/sdw-run/SKILL.md', 'skills/sdw-router/SKILL.md']) {
    assert.match(contents.get(skillMd), /sdw-rules/i, `${skillMd} must reference sdw-rules`);
  }

  // INV1 / NS5: One-way dependency — product skill files must never reference repository-root docs.
  const violations = [];
  for (const [rel, text] of contents.entries()) {
    const lines = text.split(/\r?\n/);
    lines.forEach((line, idx) => {
      const match = line.match(ROOT_DOC_REF_RE);
      if (match) {
        violations.push(`${rel}:${idx + 1} references repository-root file "${match[0]}"`);
      }
    });
  }
  assert.deepEqual(violations, [], `product skills must not reference repository-root files: ${violations.join('; ')}`);
});

test('AC5 / INV2 / NS5: sdw-batch, sdw-run, and sdw-router SKILL.md stay within the 120-line budget', () => {
  const tier1Skills = [
    'skills/sdw-batch/SKILL.md',
    'skills/sdw-run/SKILL.md',
    'skills/sdw-router/SKILL.md'
  ];

  for (const rel of tier1Skills) {
    const text = fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
    const lineCount = text.split(/\r?\n/).length;
    assert.ok(lineCount <= 120, `${rel} must be <= 120 lines (found ${lineCount})`);
  }
});

test('AC5 / NS5: sdw-rules doctor and audit-skills pass on live repo and reject budget, purity, and rules violations', (t) => {
  const doctorOut = runNodeJson(RULES_CLI, ['doctor', '--json']);
  assert.equal(doctorOut.passed, true, `sdw-rules doctor failed: ${JSON.stringify(doctorOut.violations)}`);
  assert.equal(doctorOut.violationsCount, 0);

  const auditOut = runNodeJson(RULES_CLI, ['audit-skills', '--json']);
  assert.equal(auditOut.passed, true, `sdw-rules audit-skills failed: ${JSON.stringify(auditOut.violations)}`);
  assert.equal(auditOut.violationsCount, 0);

  for (const skillName of ['sdw-batch', 'sdw-run', 'sdw-router']) {
    const entry = auditOut.skills.find((s) => s.name === skillName);
    assert.ok(entry, `audit-skills must include ${skillName}`);
    assert.equal(entry.verdict, 'pass', `audit-skills verdict for ${skillName} must be pass`);
    assert.ok(entry.skillMd.lines <= 120, `${skillName}/SKILL.md must be <= 120 lines (found ${entry.skillMd.lines})`);
  }

  // Negative fixture: > 120 lines fails both doctor and audit-skills.
  const budgetRoot = makeTempDir(t, 'sdw-501-budget-');
  makeValidSkillFixture(
    budgetRoot,
    'over-budget',
    Array.from({ length: 120 }, (_, i) => `Padding line ${i + 1}`)
  );
  const budgetDoctor = sdwRules.cmdDoctor({ root: budgetRoot });
  assert.equal(budgetDoctor.passed, false);
  assert.equal(budgetDoctor.violations[0].rule, 'line_budget_exceeded');
  const budgetAudit = sdwRules.cmdAuditSkills({ root: budgetRoot });
  assert.equal(budgetAudit.passed, false);
  assert.equal(budgetAudit.violations[0].rule, 'skill_md_budget_exceeded');

  // Negative fixture: repository-root harness doc reference fails doctor.
  const purityRoot = makeTempDir(t, 'sdw-501-purity-');
  makeValidSkillFixture(purityRoot, 'root-ref', ['See AGENTS.md and GLOSSARY.md for repo rules.']);
  const purityDoctor = sdwRules.cmdDoctor({ root: purityRoot });
  assert.equal(purityDoctor.passed, false);
  assert.equal(
    purityDoctor.violations.some((v) => v.rule === 'harness_document_reference'),
    true,
    'doctor must report harness_document_reference for root harness docs'
  );
  assert.deepEqual(
    purityDoctor.violations
      .filter((v) => v.rule === 'harness_document_reference')
      .map((v) => v.skill),
    ['root-ref', 'root-ref']
  );

  // Negative fixture: missing sdw-rules reference fails doctor.
  const noRulesRoot = makeTempDir(t, 'sdw-501-norules-');
  const noRulesPath = makeValidSkillFixture(noRulesRoot, 'no-rules');
  fs.writeFileSync(
    noRulesPath,
    fs.readFileSync(noRulesPath, 'utf8').replace(/sdw-rules/gi, 'local-policy'),
    'utf8'
  );
  const noRulesDoctor = sdwRules.cmdDoctor({ root: noRulesRoot });
  assert.equal(noRulesDoctor.passed, false);
  assert.deepEqual(
    noRulesDoctor.violations.map((v) => v.rule),
    ['missing_rules_reference']
  );
});

test('AC4 / AC5 consumer: sdw-router doctor discovers sdw-batch, sdw-run, sdw-router, and sdw-monitor as readable canonical skills', () => {
  const report = sdwRouter.doctorCheck({ root: REPO_ROOT, homeDir: null });
  assert.equal(report.passed, true, `sdw-router doctor failed: ${JSON.stringify(report.issues)}`);

  for (const skillName of ['sdw-batch', 'sdw-run', 'sdw-router', 'sdw-monitor']) {
    const skill = report.skills.find((s) => s.name === skillName);
    assert.ok(skill, `sdw-router doctor must discover ${skillName}`);
    assert.equal(skill.locationType, 'canonical', `${skillName} must resolve from canonical skills/`);
    assert.equal(skill.hasSkillMd, true, `${skillName} must have SKILL.md`);
  }
});
