'use strict';

// Spec 00080 (issue #105): llmConfig per agent role — Test Authoring (Task 1, Core Logic).
// Strictly asserts AC1-AC5 without touching production code. Every test below
// FAILS against the current implementation (no llmConfig support) and must
// PASS once the core-logic implementation lands.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');

const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
const harnessAdapters = require('../skills/sdw-run/scripts/harness_adapters.cjs');
const scoreEvaluator = require('../skills/sdw-run/scripts/score_evaluator.cjs');
const reviewEvaluator = require('../skills/sdw-run/scripts/review_evaluator.cjs');
const { runDoctor, EXPECTED_SKILLS } = require('../skills/sdw-doctor/scripts/sdw_doctor.cjs');

const LLM_ROLES = ['orch', 'implement', 'test', 'judge', 'reviewer', 'fixer', 'ship', 'retro', 'refine'];
const VALID_EFFORTS = ['low', 'medium', 'high'];

// The central resolver is new. Accept either home so the implementer can pick:
// skills/sdw-config/scripts/llm_config.cjs (dedicated) or sdw_config.cjs export.
function loadResolver() {
  try {
    const dedicated = require('../skills/sdw-config/scripts/llm_config.cjs');
    if (dedicated && typeof dedicated.resolveLlmConfig === 'function') return dedicated.resolveLlmConfig;
    if (typeof dedicated === 'function') return dedicated;
  } catch (_) { /* dedicated module does not exist yet */ }
  if (sdwConfig && typeof sdwConfig.resolveLlmConfig === 'function') return sdwConfig.resolveLlmConfig;
  return null;
}

// Normalise resolver output: string model ID or { model, effort, source }.
function resolveFor(config, role) {
  const resolver = loadResolver();
  assert.ok(resolver, 'resolveLlmConfig helper must exist (skills/sdw-config/scripts/llm_config.cjs or sdw_config.cjs export)');
  let out;
  let tried = [];
  for (const args of [[config, role], [role, config]]) {
    try {
      out = resolver(...args);
      if (out !== undefined) break;
    } catch (e) {
      tried.push(e.message);
    }
  }
  assert.ok(out !== undefined, `resolveLlmConfig must resolve role "${role}" (tried both arg orders: ${tried.join(' | ')})`);
  if (typeof out === 'string') return { model: out, effort: null, source: null };
  assert.ok(out && typeof out === 'object', `resolveLlmConfig("${role}") must return a model ID string or { model, effort, source }`);
  return { model: out.model, effort: out.effort ?? null, source: out.source ?? null };
}

function minimalConfig(overrides = {}) {
  return { specsDir: '{projectRoot}/.sdw/specs', ...overrides };
}

// ---------------------------------------------------------------- AC1 ---

test('AC1: llmConfig schema registered with the 9 role keys and current default', () => {
  const schemaProps = sdwConfig.DEFAULT_SCHEMA && sdwConfig.DEFAULT_SCHEMA.properties;
  assert.ok(schemaProps && schemaProps.llmConfig, 'DEFAULT_SCHEMA must define an llmConfig section');
  const roleProps = (schemaProps.llmConfig && schemaProps.llmConfig.properties) || {};
  for (const role of LLM_ROLES) {
    assert.ok(roleProps[role], `DEFAULT_SCHEMA llmConfig must define key "${role}"`);
  }
  assert.equal(schemaProps.llmConfig.additionalProperties, false, 'llmConfig must reject unknown keys at schema level');

  const onDisk = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '.sdw', 'config.schema.json'), 'utf8'));
  assert.ok(onDisk.properties && onDisk.properties.llmConfig, '.sdw/config.schema.json must define llmConfig');
  for (const role of LLM_ROLES) {
    assert.ok(onDisk.properties.llmConfig.properties[role], `config.schema.json llmConfig must define key "${role}"`);
  }

  const valid = sdwConfig.validateConfigSchema(minimalConfig({
    llmConfig: {
      orch: 'current', implement: 'current', test: 'current', judge: 'current',
      reviewer: 'current', fixer: 'current', ship: 'current', retro: 'current', refine: 'current'
    }
  }));
  assert.equal(valid.valid, true, `All-current llmConfig must validate: ${JSON.stringify(valid.errors)}`);
});

test('AC1: unknown llmConfig key fails validation', () => {
  const typo = sdwConfig.validateConfigSchema(minimalConfig({ llmConfig: { reviewr: 'some-model' } }));
  assert.equal(typo.valid, false, 'Unknown llmConfig key "reviewr" must fail validation');
  assert.ok(typo.errors.some(e => e.includes('llmConfig') && e.includes('reviewr')), `Error must name the unknown key: ${JSON.stringify(typo.errors)}`);

  const batch = sdwConfig.validateConfigSchema(minimalConfig({ llmConfig: { batch: 'some-model' } }));
  assert.equal(batch.valid, false, '"batch" is an orch alias, not an llmConfig key, and must fail validation');
});

test('AC1: empty model string and non-string values fail validation', () => {
  const empty = sdwConfig.validateConfigSchema(minimalConfig({ llmConfig: { judge: '' } }));
  assert.equal(empty.valid, false, 'Empty llmConfig model string must fail validation');
  assert.ok(empty.errors.some(e => e.includes('llmConfig')), `Error must mention llmConfig: ${JSON.stringify(empty.errors)}`);

  const blank = sdwConfig.validateConfigSchema(minimalConfig({ llmConfig: { judge: '   ' } }));
  assert.equal(blank.valid, false, 'Blank llmConfig model string must fail validation');

  const numeric = sdwConfig.validateConfigSchema(minimalConfig({ llmConfig: { judge: 42 } }));
  assert.equal(numeric.valid, false, 'Non-string llmConfig value must fail validation');
});

test('AC1: invalid effort values fail validation; object shape carries model+effort', () => {
  const badEffort = sdwConfig.validateConfigSchema(minimalConfig({
    llmConfig: { judge: { model: 'judge-model', effort: 'ultra' } }
  }));
  assert.equal(badEffort.valid, false, 'Effort outside low/medium/high must fail validation');
  assert.ok(badEffort.errors.some(e => e.includes('llmConfig')), `Error must mention llmConfig: ${JSON.stringify(badEffort.errors)}`);

  const emptyObjModel = sdwConfig.validateConfigSchema(minimalConfig({
    llmConfig: { judge: { model: '', effort: 'low' } }
  }));
  assert.equal(emptyObjModel.valid, false, 'Object shape with empty model must fail validation');

  for (const effort of VALID_EFFORTS) {
    const ok = sdwConfig.validateConfigSchema(minimalConfig({
      llmConfig: { judge: { model: 'judge-model', effort } }
    }));
    assert.equal(ok.valid, true, `Effort "${effort}" must validate: ${JSON.stringify(ok.errors)}`);
  }
});

test('AC1: absent, null, and "current" inherit the harness model', () => {
  assert.equal(resolveFor({}, 'judge').model, 'current');
  assert.equal(resolveFor({ llmConfig: {} }, 'judge').model, 'current');
  assert.equal(resolveFor({ llmConfig: { judge: null } }, 'judge').model, 'current');
  assert.equal(resolveFor({ llmConfig: { judge: 'current' } }, 'judge').model, 'current');
  for (const role of LLM_ROLES) {
    assert.equal(resolveFor({}, role).model, 'current', `Absent llmConfig.${role} must inherit ("current")`);
  }
});

// ---------------------------------------------------------------- AC2 ---

test('AC2: explicit llmConfig value wins over every legacy per-section knob', () => {
  const config = {
    llmConfig: {
      judge: 'llm-judge-strong',
      reviewer: 'llm-reviewer-cheap',
      implement: 'llm-implement-pro'
    },
    scoring: { judgeModel: 'legacy-judge', judgeEffort: 'high' },
    codeReview: { model: 'legacy-reviewer', effort: 'high' },
    harness: { subagent: { defaultModel: 'legacy-default', defaultEffort: 'low' } }
  };
  assert.equal(resolveFor(config, 'judge').model, 'llm-judge-strong');
  assert.equal(resolveFor(config, 'reviewer').model, 'llm-reviewer-cheap');
  assert.equal(resolveFor(config, 'implement').model, 'llm-implement-pro');

  const judgeRes = resolveFor(config, 'judge');
  if (judgeRes.source) assert.equal(judgeRes.source, 'llmConfig');
});

test('AC2: legacy knob is the fallback when llmConfig is absent for the role', () => {
  assert.equal(
    resolveFor({ scoring: { judgeModel: 'legacy-judge' } }, 'judge').model,
    'legacy-judge'
  );
  assert.equal(
    resolveFor({ codeReview: { model: 'legacy-reviewer' } }, 'reviewer').model,
    'legacy-reviewer'
  );
  assert.equal(
    resolveFor({ harness: { subagent: { defaultModel: 'legacy-default' } } }, 'implement').model,
    'legacy-default'
  );
  // test shares the implement default surface
  assert.equal(
    resolveFor({ harness: { subagent: { defaultModel: 'legacy-default' } } }, 'test').model,
    'legacy-default'
  );
});

test('AC2: ultimate fallback is "current" when neither llmConfig nor legacy knob is set', () => {
  for (const role of LLM_ROLES) {
    assert.equal(resolveFor({}, role).model, 'current', `Role "${role}" must fall back to "current"`);
  }
});

// ---------------------------------------------------------------- AC3 ---

test('AC3: judge envelope carries the resolved model and effort', () => {
  const config = { llmConfig: { judge: { model: 'judge-model-xyz', effort: 'low' } } };
  const expected = resolveFor(config, 'judge');
  assert.equal(expected.model, 'judge-model-xyz');

  const envelope = scoreEvaluator.buildJudgeEnvelope({
    slug: 'spec', runId: 'run-1', targetRoot: process.cwd(),
    acs: [], diff: '', judge: {}, config, llmConfig: config.llmConfig, skillsRoot: 'skills'
  });
  assert.equal(envelope.role, 'conformance_judge');
  assert.equal(envelope.model, 'judge-model-xyz', 'Judge envelope must carry the llmConfig model');
  assert.equal(envelope.effort, expected.effort || 'low', 'Judge envelope must carry the resolved effort');
});

test('AC3: reviewer and fixer envelopes carry the resolved model and effort', () => {
  const config = {
    llmConfig: {
      reviewer: { model: 'reviewer-model-xyz', effort: 'low' },
      fixer: { model: 'fixer-model-xyz', effort: 'medium' }
    }
  };
  const reviewerEnvelope = reviewEvaluator.buildReviewerEnvelope({
    slug: 'spec', runId: 'run-1', targetRoot: process.cwd(),
    reviewConfig: {}, config, llmConfig: config.llmConfig, skillsRoot: 'skills'
  });
  assert.equal(reviewerEnvelope.role, 'code_reviewer');
  assert.equal(reviewerEnvelope.model, 'reviewer-model-xyz', 'Reviewer envelope must carry the llmConfig model');
  assert.equal(reviewerEnvelope.effort, 'low', 'Reviewer envelope must carry the resolved effort');

  const fixerEnvelope = reviewEvaluator.buildFixerEnvelope({
    slug: 'spec', runId: 'run-1', targetRoot: process.cwd(),
    findings: [], config, llmConfig: config.llmConfig, skillsRoot: 'skills'
  });
  assert.equal(fixerEnvelope.role, 'review_fixer');
  assert.equal(fixerEnvelope.model, 'fixer-model-xyz', 'Fixer envelope must carry the llmConfig model');
  assert.equal(fixerEnvelope.effort, 'medium', 'Fixer envelope must carry the resolved effort');
});

test('AC3: every harness adapter dispatch carries the resolved model and effort', () => {
  const roleToTaskRole = {
    implement: 'implementation',
    test: 'test_author',
    judge: 'conformance_judge',
    reviewer: 'code_reviewer',
    fixer: 'review_fixer'
  };
  const config = {
    llmConfig: {
      implement: 'implement-model-a', test: 'test-model-b', judge: 'judge-model-c',
      reviewer: 'reviewer-model-d', fixer: 'fixer-model-e'
    }
  };
  for (const adapter of ['antigravity', 'opencode', 'claude-code', 'cursor', 'generic']) {
    for (const [llmKey, taskRole] of Object.entries(roleToTaskRole)) {
      const expectedModel = config.llmConfig[llmKey];
      const dispatch = harnessAdapters.formatDispatch(
        adapter,
        { taskId: `task-${llmKey}`, title: llmKey, role: taskRole, promptFile: `.sdw/state/x/task-${llmKey}.prompt.md` },
        { config }
      );
      const serialized = JSON.stringify(dispatch);
      assert.ok(
        serialized.includes(expectedModel),
        `${adapter}/${llmKey}: dispatch must carry resolved model "${expectedModel}": ${serialized}`
      );
    }
  }
});

// ---------------------------------------------------------------- AC4 ---

test('AC4: command and host modes record the resolved model without changing dispatch behaviour', () => {
  const cmdConfig = {
    scoring: { judgeMode: 'command', judgeCommand: 'node judge.cjs' },
    llmConfig: { judge: 'judge-model-xyz' }
  };
  const cmdJudge = scoreEvaluator.resolveJudgeConfig(cmdConfig);
  assert.equal(cmdJudge.judgeMode, 'command', 'Command judge mode must be preserved');
  assert.equal(cmdJudge.model, 'judge-model-xyz', 'Command-mode judge must record the llmConfig model key');

  const hostConfig = { scoring: { judgeMode: 'host' }, llmConfig: { judge: 'judge-model-xyz' } };
  const hostJudge = scoreEvaluator.resolveJudgeConfig(hostConfig);
  assert.equal(hostJudge.judgeMode, 'host', 'Host judge mode must be preserved');
  assert.equal(hostJudge.model, 'judge-model-xyz', 'Host-mode judge must record the llmConfig model key');

  const reviewCmd = reviewEvaluator.resolveReviewConfig(
    { codeReview: { mode: 'command', command: 'node review.cjs' }, llmConfig: { reviewer: 'reviewer-model-xyz' } }, {}
  );
  assert.equal(reviewCmd.mode, 'command', 'Command review mode must be preserved');
  assert.equal(reviewCmd.model, 'reviewer-model-xyz', 'Command-mode reviewer must record the llmConfig model key');
});

// ---------------------------------------------------------------- AC5 ---

function makeDoctorHome() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-llm-doctor-root-'));
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-llm-doctor-home-'));
  const skillsRoot = path.join(root, '.agents', 'skills');
  fs.mkdirSync(skillsRoot, { recursive: true });
  for (const name of EXPECTED_SKILLS) {
    const dir = path.join(skillsRoot, name);
    fs.mkdirSync(path.join(dir, 'scripts'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'references'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'references', 'notes.md'), '# Notes\n', 'utf8');
    fs.writeFileSync(path.join(dir, 'scripts', 'tool.cjs'), "'use strict';\nconsole.log('ok');\n", 'utf8');
    const rules = name === 'sdw-rules' ? '' : '\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md).\n';
    fs.writeFileSync(path.join(dir, 'SKILL.md'),
      `---\nname: ${name}\ndescription: Test skill ${name}.\nversion: 0.1.0\ninvocation_names:\n  - ${name}\n---\n# ${name}\n\n> When this skill is loaded, output "${name} loaded."\n${rules}See [notes](references/notes.md).\n`,
      'utf8');
  }
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  fs.writeFileSync(path.join(root, '.sdw', 'config.schema.json'), '{}\n', 'utf8');
  fs.writeFileSync(path.join(root, '.sdw', 'directory-structure.md'), '# Structure\n', 'utf8');
  fs.writeFileSync(path.join(specsDir, 'index.specs.md'),
    '# Specification Index\n\n| Prefix | Slug | Title | Status | Source | Spec Date | Validation | Archival Date |\n|---|---|---|---|---|---|---|---|\n| 00001 | 00001-demo | Demo | pending | local | 2026-10-21 | PASS | - |\n', 'utf8');
  fs.writeFileSync(path.join(specsDir, '00001-demo.md'),
    '---\nid: null\nslug: 00001-demo\ntitle: "Demo"\nsource: local\nstatus: draft\nspecDate: 2026-10-21\n---\n# Specification — Demo\n## Description\nDemo description.\n### Design Intent\nDemo intent.\n## Acceptance Criteria\n- AC1: The system shall demonstrate a doctor check.\n## Notes\nNone.\n## Out of Scope\n| Feature | Reason |\n|---|---|\n| Out | Scope |\n## Assumptions & Open Questions\n| Assumption | Chosen default | Rationale | Confirmed |\n|---|---|---|---|\n| A | B | C | y |\n## Definition of Ready (DoR)\n| Readiness Item | Requirement | Verification Method |\n|---|---|---|\n| R | V | M |\n## Validation & Observation Notes\n### Telemetry & Observable Signals\n- Signals\n### Negative & Failing Test Scenarios\n- Rejection of invalid input\n', 'utf8');
  return { root, home };
}

test('AC5: sdw-doctor check fails on invalid llmConfig keys or values', () => {
  const { root, home } = makeDoctorHome();
  try {
    fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
      specsDir: '{projectRoot}/.sdw/specs',
      llmConfig: { reviewr: 'typo-model' }
    }, null, 2), 'utf8');
    const badKey = runDoctor({ root, homeDir: home });
    assert.equal(badKey.ok, false, 'sdw-doctor must fail on an unknown llmConfig key');
    const text = JSON.stringify(badKey.findings);
    assert.ok(text.includes('llmConfig'), `Doctor findings must name llmConfig: ${text}`);

    fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
      specsDir: '{projectRoot}/.sdw/specs',
      llmConfig: { judge: '' }
    }, null, 2), 'utf8');
    const badValue = runDoctor({ root, homeDir: home });
    assert.equal(badValue.ok, false, 'sdw-doctor must fail on an empty llmConfig value');
    assert.ok(JSON.stringify(badValue.findings).includes('llmConfig'), 'Doctor findings must name llmConfig for bad values');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('AC5: sdw-config check reports the effective model, effort, and source per role', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-llm-cfgcheck-'));
  try {
    sdwConfig.cmdInit({ root: tmpDir });
    fs.writeFileSync(path.join(tmpDir, '.sdw', 'config.json'), JSON.stringify({
      specsDir: '{projectRoot}/.sdw/specs',
      availableModels: ['judge-model-xyz', 'reviewer-model-xyz', 'legacy-judge-should-lose', 'legacy-reviewer-should-lose'],
      llmConfig: { judge: { model: 'judge-model-xyz', effort: 'low' }, reviewer: 'reviewer-model-xyz' },
      scoring: { judgeModel: 'legacy-judge-should-lose' },
      codeReview: { model: 'legacy-reviewer-should-lose' }
    }, null, 2), 'utf8');

    const skillsFixture = path.resolve(__dirname, '../skills');
    const lines = [];
    const originalLog = console.log;
    console.log = (...args) => lines.push(args.join(' '));
    let code;
    try {
      code = sdwConfig.cmdCheck({ root: tmpDir, skillsRoot: skillsFixture });
    } finally {
      console.log = originalLog;
    }
    assert.equal(code, 0, 'A valid llmConfig must pass sdw-config check');
    const output = lines.join('\n');
    for (const role of LLM_ROLES) {
      assert.ok(output.includes(role), `sdw-config check must report role "${role}":\n${output}`);
    }
    assert.ok(output.includes('judge-model-xyz'), `Check output must show the effective judge model:\n${output}`);
    assert.ok(output.includes('reviewer-model-xyz'), `Check output must show the effective reviewer model:\n${output}`);
    assert.ok(/llmConfig|legacy|current/.test(output), `Check output must show the per-role source:\n${output}`);
    assert.ok(/low|medium|high/.test(output), `Check output must show the per-role effort:\n${output}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Convergence: sdw-config check reports merged legacy defaults (implement=test=flash)', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-llm-cfgmerged-'));
  try {
    sdwConfig.cmdInit({ root: tmpDir });
    fs.writeFileSync(path.join(tmpDir, '.sdw', 'config.json'), JSON.stringify({
      specsDir: '{projectRoot}/.sdw/specs'
    }, null, 2), 'utf8');

    const skillsFixture = path.resolve(__dirname, '../skills');
    const lines = [];
    const originalLog = console.log;
    console.log = (...args) => lines.push(args.join(' '));
    let code;
    try {
      code = sdwConfig.cmdCheck({ root: tmpDir, skillsRoot: skillsFixture });
    } finally {
      console.log = originalLog;
    }
    assert.equal(code, 0, 'A minimal config must pass sdw-config check');
    const output = lines.join('\n');
    assert.ok(/implement: model=flash effort=\S+ source=legacy/.test(output), `check must report merged legacy default for implement:\n${output}`);
    assert.ok(/test: model=flash effort=\S+ source=legacy/.test(output), `check must report merged legacy default for test:\n${output}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
