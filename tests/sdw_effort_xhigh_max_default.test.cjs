'use strict';

// Spec 00124 (issue #179): full effort vocabulary low|medium|high|xhigh|max|default
// for every llmConfig role and for harness.subagent.defaultEffort.
// Test Authoring (task-1-test): strictly asserts AC1-AC4 without touching
// production code. AC1/AC2/AC3 assertions FAIL against the current implementation
// (effort is still clamped to low|medium|high) and must PASS once the
// implementation lands. AC4 pins legacy free-form behaviour as-is.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');

const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
const llmConfigHelper = require('../skills/sdw-config/scripts/llm_config.cjs');
const harnessAdapters = require('../skills/sdw-run/scripts/harness_adapters.cjs');
const scoreEvaluator = require('../skills/sdw-run/scripts/score_evaluator.cjs');
const reviewEvaluator = require('../skills/sdw-run/scripts/review_evaluator.cjs');

const EFFORT_SET = ['low', 'medium', 'high', 'xhigh', 'max', 'default'];
const NEW_EFFORTS = ['xhigh', 'max', 'default'];
const LLM_ROLES = ['implement', 'test', 'judge', 'reviewer', 'fixer', 'ship', 'retro', 'refine'];

const SKILLS_FIXTURE = path.resolve(__dirname, '../skills');
const SKILL_SCHEMA = path.resolve(__dirname, '../skills/sdw-config/references/config.schema.json');
const WORKSPACE_SCHEMA = path.resolve(__dirname, '../.sdw/config.schema.json');
const CONFIG_SPEC = path.resolve(__dirname, '../skills/sdw-config/references/config_spec.md');

// Role effort enum as declared in any JSON schema document (skill copy,
// workspace copy, and sdw_config.cjs DEFAULT_SCHEMA share the same shape).
function roleEffortEnum(schema, role) {
  const roleNode = schema.properties.llmConfig.properties[role];
  const branch = (roleNode.anyOf || []).find(b => b && b.type === 'object');
  assert.ok(branch, `schema must declare an object branch for llmConfig.${role}`);
  return branch.properties.effort.enum;
}

function defaultEffortEnum(schema) {
  return schema.properties.harness.properties.subagent.properties.defaultEffort.enum;
}

function makeCheckRoot(config) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-effort-check-'));
  sdwConfig.cmdInit({ root: tmpDir });
  const configPath = path.join(tmpDir, '.sdw', 'config.json');
  fs.writeFileSync(configPath, JSON.stringify({ specsDir: '{projectRoot}/.sdw/specs', ...config }, null, 2), 'utf8');
  return { tmpDir, configPath };
}

function runCheck(tmpDir) {
  const lines = [];
  const originalLog = console.log;
  console.log = (...args) => lines.push(args.join(' '));
  let code;
  try {
    code = sdwConfig.cmdCheck({ root: tmpDir, skillsRoot: SKILLS_FIXTURE });
  } finally {
    console.log = originalLog;
  }
  return { code, output: lines.join('\n') };
}

// ---------------------------------------------------------------- AC1 ---

test('AC1: sdw-config check accepts the full effort set for every llmConfig role', () => {
  for (const effort of EFFORT_SET) {
    const llmConfig = {};
    for (const role of LLM_ROLES) llmConfig[role] = { model: 'current', effort };
    const { tmpDir } = makeCheckRoot({ llmConfig });
    try {
      const { code, output } = runCheck(tmpDir);
      assert.equal(code, 0, `effort "${effort}" must pass sdw-config check:\n${output}`);
      for (const role of LLM_ROLES) {
        const line = output.split('\n').find(l => l.trim().startsWith(`- ${role}:`));
        assert.ok(line, `check must report role "${role}" (effort ${effort}):\n${output}`);
        assert.ok(
          line.includes(`effort=${effort} `) || line.endsWith(`effort=${effort}`),
          `role "${role}" must report exactly effort=${effort}, got: ${line}`
        );
      }
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }
});

test('AC1: sdw-config check accepts the full effort set for harness.subagent.defaultEffort', () => {
  for (const effort of EFFORT_SET) {
    const { tmpDir } = makeCheckRoot({ harness: { subagent: { defaultEffort: effort } } });
    try {
      const { code, output } = runCheck(tmpDir);
      assert.equal(code, 0, `harness.subagent.defaultEffort "${effort}" must pass sdw-config check:\n${output}`);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }
});

test('AC1: an unknown effort value fails sdw-config check with a descriptive error and writes nothing', () => {
  // Role-level rejection with the documented example value "ultra".
  const { tmpDir, configPath } = makeCheckRoot({ llmConfig: { judge: { model: 'current', effort: 'ultra' } } });
  try {
    const before = fs.readFileSync(configPath, 'utf8');
    const { code, output } = runCheck(tmpDir);
    assert.equal(code, 1, `effort "ultra" must fail sdw-config check:\n${output}`);
    assert.ok(output.includes('effort'), `error must name the effort property:\n${output}`);
    assert.ok(output.includes('ultra'), `error must quote the offending value "ultra":\n${output}`);
    for (const allowed of EFFORT_SET) {
      assert.ok(output.includes(allowed), `error must list the allowed value "${allowed}":\n${output}`);
    }
    assert.equal(
      fs.readFileSync(configPath, 'utf8'),
      before,
      'a failed sdw-config check must be fail-closed: config.json stays byte-identical'
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // defaultEffort-level rejection.
  const second = makeCheckRoot({ harness: { subagent: { defaultEffort: 'ultra' } } });
  try {
    const { code, output } = runCheck(second.tmpDir);
    assert.equal(code, 1, `defaultEffort "ultra" must fail sdw-config check:\n${output}`);
    assert.ok(output.includes('defaultEffort'), `error must name harness.subagent.defaultEffort:\n${output}`);
    assert.ok(output.includes('ultra'), `error must quote the offending value "ultra":\n${output}`);
    for (const allowed of EFFORT_SET) {
      assert.ok(output.includes(allowed), `error must list the allowed value "${allowed}":\n${output}`);
    }
  } finally {
    fs.rmSync(second.tmpDir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------- AC2 ---

test('AC2: resolveLlmConfig carries xhigh/max/default verbatim for every llmConfig role', () => {
  for (const role of LLM_ROLES) {
    for (const effort of NEW_EFFORTS) {
      const res = llmConfigHelper.resolveLlmConfig(
        { llmConfig: { [role]: { model: `${role}-model`, effort } } },
        role
      );
      assert.equal(res.model, `${role}-model`, `resolveLlmConfig("${role}") must keep the configured model`);
      assert.equal(
        res.effort,
        effort,
        `resolveLlmConfig("${role}") must carry effort "${effort}" verbatim, got ${JSON.stringify(res.effort)}`
      );
    }
  }
});

test('AC2: judge envelope carries the configured effort verbatim with no clamp to high', () => {
  const config = { llmConfig: { judge: { model: 'judge-model', effort: 'xhigh' } } };
  const snapshot = JSON.parse(JSON.stringify(config));
  const envelope = scoreEvaluator.buildJudgeEnvelope({
    slug: 'spec', runId: 'run-1', targetRoot: process.cwd(),
    acs: [], diff: '', judge: {}, config, llmConfig: config.llmConfig, skillsRoot: 'skills'
  });
  assert.equal(envelope.effort, 'xhigh', `judge envelope effort must be exactly "xhigh", got ${JSON.stringify(envelope.effort)}`);
  assert.deepEqual(config, snapshot, 'envelope builders must treat the config input as read-only');
});

test('AC2: reviewer and fixer envelopes carry max/default verbatim', () => {
  const config = {
    llmConfig: {
      reviewer: { model: 'reviewer-model', effort: 'max' },
      fixer: { model: 'fixer-model', effort: 'default' }
    }
  };
  const snapshot = JSON.parse(JSON.stringify(config));

  const reviewerEnvelope = reviewEvaluator.buildReviewerEnvelope({
    slug: 'spec', runId: 'run-1', targetRoot: process.cwd(),
    reviewConfig: {}, config, llmConfig: config.llmConfig, skillsRoot: 'skills'
  });
  assert.equal(reviewerEnvelope.effort, 'max', `reviewer envelope effort must be exactly "max", got ${JSON.stringify(reviewerEnvelope.effort)}`);

  const fixerEnvelope = reviewEvaluator.buildFixerEnvelope({
    slug: 'spec', runId: 'run-1', targetRoot: process.cwd(),
    findings: [], config, llmConfig: config.llmConfig, skillsRoot: 'skills'
  });
  assert.equal(fixerEnvelope.effort, 'default', `fixer envelope effort must be exactly "default", got ${JSON.stringify(fixerEnvelope.effort)}`);

  assert.deepEqual(config, snapshot, 'envelope builders must treat the config input as read-only');
});

test('AC2: judge/reviewer/fixer/implement/test dispatch reaches every harness adapter with the effort unchanged', () => {
  const rolePairs = [
    ['implement', 'implementation'],
    ['test', 'test_author'],
    ['judge', 'conformance_judge'],
    ['reviewer', 'code_reviewer'],
    ['fixer', 'review_fixer']
  ];
  const adapters = ['antigravity', 'opencode', 'claude-code', 'cursor', 'generic', 'dsh'];

  for (const [llmRole, taskRole] of rolePairs) {
    for (const effort of NEW_EFFORTS) {
      const config = { llmConfig: { [llmRole]: { model: `${llmRole}-model`, effort } } };
      const taskContext = {
        taskId: `task-${llmRole}`,
        title: llmRole,
        role: taskRole,
        promptFile: `.sdw/state/x/task-${llmRole}.prompt.md`
      };
      for (const adapter of adapters) {
        const dispatch = harnessAdapters.formatDispatch(adapter, taskContext, { config });
        assert.equal(
          dispatch.effort,
          effort,
          `${adapter}/${llmRole}: dispatch envelope effort must be exactly "${effort}", got ${JSON.stringify(dispatch.effort)}`
        );
      }
      // The two adapters that expose an effort flag must receive it, not drop it.
      const opencode = harnessAdapters.formatDispatch('opencode', taskContext, { config });
      if (effort === 'default') {
        assert.ok(
          !opencode.command.includes('#default'),
          `opencode/${llmRole} command must omit #default for sentinel "default": ${opencode.command}`
        );
      } else {
        assert.ok(
          opencode.command.includes(`#${effort}`),
          `opencode/${llmRole} command must carry #${effort}: ${opencode.command}`
        );
      }
      const antigravity = harnessAdapters.formatDispatch('antigravity', taskContext, { config });
      if (effort === 'default') {
        assert.ok(
          !antigravity.command.includes('--effort'),
          `antigravity/${llmRole} command must omit --effort for sentinel "default" (spec 00199 AC4): ${antigravity.command}`
        );
      } else {
        assert.ok(
          antigravity.command.includes(`--effort ${effort}`),
          `antigravity/${llmRole} command must carry --effort ${effort}: ${antigravity.command}`
        );
      }
    }
  }
});

test('AC2: absent effort keeps the exact built-in fallbacks (pin: low for dispatch, null for judge)', () => {
  const dispatch = harnessAdapters.formatDispatch(
    'opencode',
    { taskId: 'task-x', title: 'x', role: 'implementation', promptFile: '.sdw/state/x/task.prompt.md' },
    { config: {} }
  );
  assert.equal(dispatch.effort, 'low', 'built-in dispatch effort fallback must stay exactly "low"');

  const judgeEnvelope = scoreEvaluator.buildJudgeEnvelope({
    slug: 'spec', runId: 'run-1', targetRoot: process.cwd(),
    acs: [], diff: '', judge: {}, config: {}, skillsRoot: 'skills'
  });
  assert.equal(judgeEnvelope.effort, null, 'judge envelope with no configured effort must stay exactly null');
});

// ---------------------------------------------------------------- AC3 ---

test('AC3: skill and workspace config schemas stay byte-identical', () => {
  const skillBytes = fs.readFileSync(SKILL_SCHEMA);
  const workspaceBytes = fs.readFileSync(WORKSPACE_SCHEMA);
  assert.ok(
    skillBytes.equals(workspaceBytes),
    'skills/sdw-config/references/config.schema.json must be byte-identical to .sdw/config.schema.json'
  );
  // Both must parse, or the byte-identity above is meaningless.
  JSON.parse(skillBytes.toString('utf8'));
  JSON.parse(workspaceBytes.toString('utf8'));
});

test('AC3: both schemas enumerate exactly the full effort set for every role and defaultEffort', () => {
  for (const file of [SKILL_SCHEMA, WORKSPACE_SCHEMA]) {
    const schema = JSON.parse(fs.readFileSync(file, 'utf8'));
    const label = path.relative(path.resolve(__dirname, '..'), file);
    for (const role of LLM_ROLES) {
      assert.deepEqual(
        roleEffortEnum(schema, role),
        EFFORT_SET,
        `${label}: llmConfig.${role}.effort enum must be exactly ${EFFORT_SET.join('|')}`
      );
    }
    assert.deepEqual(
      defaultEffortEnum(schema),
      EFFORT_SET,
      `${label}: harness.subagent.defaultEffort enum must be exactly ${EFFORT_SET.join('|')}`
    );
  }
});

test('AC3: sdw_config.cjs validation stays in sync with the schemas and the effort set', () => {
  assert.deepEqual(
    sdwConfig.VALID_LLM_EFFORTS,
    EFFORT_SET,
    'sdwConfig.VALID_LLM_EFFORTS must be exactly the full effort set'
  );

  for (const role of LLM_ROLES) {
    assert.deepEqual(
      roleEffortEnum(sdwConfig.DEFAULT_SCHEMA, role),
      EFFORT_SET,
      `DEFAULT_SCHEMA llmConfig.${role}.effort enum must be exactly ${EFFORT_SET.join('|')}`
    );
  }
  assert.deepEqual(
    defaultEffortEnum(sdwConfig.DEFAULT_SCHEMA),
    EFFORT_SET,
    'DEFAULT_SCHEMA harness.subagent.defaultEffort enum must be exactly the full effort set'
  );

  // Every value of the set must validate for every role through the validator.
  for (const effort of EFFORT_SET) {
    const llmConfig = {};
    for (const role of LLM_ROLES) llmConfig[role] = { model: 'current', effort };
    const valid = sdwConfig.validateConfigSchema({ specsDir: '{projectRoot}/.sdw/specs', llmConfig });
    assert.equal(valid.valid, true, `validateConfigSchema must accept effort "${effort}": ${JSON.stringify(valid.errors)}`);
    const defaultValid = sdwConfig.validateConfigSchema({
      specsDir: '{projectRoot}/.sdw/specs',
      harness: { subagent: { defaultEffort: effort } }
    });
    assert.equal(defaultValid.valid, true, `validateConfigSchema must accept defaultEffort "${effort}": ${JSON.stringify(defaultValid.errors)}`);
  }
});

test('AC3: config_spec.md documents the full effort set for llmConfig roles', () => {
  const lines = fs.readFileSync(CONFIG_SPEC, 'utf8').split('\n');
  const documented = lines.find(
    line => /effort/i.test(line) && EFFORT_SET.every(value => new RegExp(`\\b${value}\\b`).test(line))
  );
  assert.ok(
    documented,
    `config_spec.md must document the effort set (${EFFORT_SET.join('|')}) on an effort row or line`
  );
  assert.ok(
    lines.some(line => /llmConfig/i.test(line) && /effort/i.test(line)),
    'config_spec.md must document the per-role llmConfig effort key'
  );
});

// ---------------------------------------------------------------- AC4 ---

test('AC4: legacy free-form effort keys stay accepted and verbatim in validation and resolution', () => {
  const valid = sdwConfig.validateConfigSchema({
    specsDir: '{projectRoot}/.sdw/specs',
    scoring: { judgeEffort: 'ultra' },
    codeReview: { effort: 'ultra' }
  });
  assert.equal(valid.valid, true, `legacy free-form effort keys must keep validating: ${JSON.stringify(valid.errors)}`);

  const judge = llmConfigHelper.resolveLlmConfig({ scoring: { judgeEffort: 'ultra' } }, 'judge');
  assert.equal(judge.effort, 'ultra', 'scoring.judgeEffort must keep resolving verbatim');

  const reviewer = llmConfigHelper.resolveLlmConfig({ codeReview: { effort: 'ultra' } }, 'reviewer');
  assert.equal(reviewer.effort, 'ultra', 'codeReview.effort must keep resolving verbatim');
});

test('AC4: sdw-config check passes legacy free-form effort values and reports them unchanged', () => {
  const { tmpDir } = makeCheckRoot({
    scoring: { judgeEffort: 'ultra' },
    codeReview: { effort: 'ultra' }
  });
  try {
    const { code, output } = runCheck(tmpDir);
    assert.equal(code, 0, `legacy free-form effort values must keep passing sdw-config check:\n${output}`);
    const judgeLine = output.split('\n').find(l => l.trim().startsWith('- judge:'));
    assert.ok(judgeLine && judgeLine.includes('effort=ultra'), `judge must report effort=ultra, got: ${judgeLine}`);
    const reviewerLine = output.split('\n').find(l => l.trim().startsWith('- reviewer:'));
    assert.ok(reviewerLine && reviewerLine.includes('effort=ultra'), `reviewer must report effort=ultra, got: ${reviewerLine}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
