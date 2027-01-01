'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');
// Spec 00406: Tier 1 fixtures isolate host markers through the shared
// helper (neutralEnv, doctor spawn env, and the 00406 tests at the end).
const harnessHelper = require('./helpers/harness.cjs');
const {
  pinHarness, pinHarnessEnv, cleanHarnessEnv, hasLiveHarnessCli, skipUnlessLiveHarness
} = harnessHelper;

function setupWorkspace(configOverride = {}) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-harness-test-'));
  const sdwDir = path.join(tmpDir, '.sdw');
  fs.mkdirSync(sdwDir, { recursive: true });
  const config = {
    specsDir: '{projectRoot}/.sdw/specs',
    stateDir: '{projectRoot}/.sdw/state',
    ...configOverride
  };
  fs.writeFileSync(path.join(sdwDir, 'config.json'), JSON.stringify(config, null, 2), 'utf8');
  return { tmpDir, sdwDir };
}

// Module under test (will be implemented in task-1-impl)
let harnessAdapters;
try {
  harnessAdapters = require('../skills/sdw-run/scripts/harness_adapters.cjs');
} catch (e) {
  harnessAdapters = null;
}

let sdwConfig;
try {
  sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
} catch (e) {
  sdwConfig = null;
}

test('00448 consolidated sdw_harness_adapters group 13 (8 cases)', async (parent) => {
await parent.test('AC1: harness.adapter configuration defaults to auto and supports valid enum values', () => {
  assert.ok(sdwConfig, 'sdw_config module must be available');
  
  // 1. Default to auto when unspecified
  const ws1 = setupWorkspace();
  const cfg1 = sdwConfig.loadConfig(ws1.tmpDir);
  assert.ok(cfg1.harness, 'config.harness must be populated');
  assert.equal(cfg1.harness.adapter, 'auto', 'Default adapter must be auto');

  // 2. Explicit valid enum values
  const validAdapters = ['auto', 'antigravity', 'claude-code', 'opencode', 'cursor', 'generic', 'dsh'];
  for (const adapter of validAdapters) {
    const ws = setupWorkspace({ harness: { adapter } });
    const cfg = sdwConfig.loadConfig(ws.tmpDir);
    assert.equal(cfg.harness.adapter, adapter, `Must load configured adapter "${adapter}"`);
  }
});

await parent.test('AC2 (updated for 00515 AC3): detectHarness requires direct session evidence', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');
  assert.equal(typeof harnessAdapters.detectHarness, 'function');

  // Antigravity detection via direct session env vars
  assert.equal(harnessAdapters.detectHarness({ ANTIGRAVITY_APP: '1' }), 'antigravity');
  assert.equal(harnessAdapters.detectHarness({ AGY_SESSION_ID: 'session-123' }), 'antigravity');

  // Spec 00515 AC3: filesystem install marker alone resolves generic (no session evidence)
  const fakeHome = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-fake-home-'));
  fs.mkdirSync(path.join(fakeHome, '.gemini', 'antigravity'), { recursive: true });
  assert.equal(harnessAdapters.detectHarness({ HOME: fakeHome }), 'generic');
  assert.equal(harnessAdapters.detectHarness({}, { homedir: fakeHome }), 'generic');

  // Claude Code detection via session env vars
  assert.equal(harnessAdapters.detectHarness({ CLAUDE_CODE: '1' }), 'claude-code');
  assert.equal(harnessAdapters.detectHarness({ CLAUDE_PROJECT_DIR: '/project' }), 'claude-code');

  // OpenCode detection: ambient API key alone resolves generic; session marker detects opencode
  assert.equal(harnessAdapters.detectHarness({ OPENCODE_API_KEY: 'test-key' }), 'generic');
  assert.equal(harnessAdapters.detectHarness({ OPENCODE_RUN: '1' }), 'opencode');

  // Cursor detection
  assert.equal(harnessAdapters.detectHarness({ CURSOR_PROJECT_DIR: '/project' }), 'cursor');

  // Generic fallback when no env markers match
  assert.equal(harnessAdapters.detectHarness({}), 'generic');
  assert.equal(harnessAdapters.detectHarness({ SOME_OTHER_VAR: 'value' }), 'generic');
});

await parent.test('AC3 (updated for 00091 AC10): Antigravity dispatch emits agy -p CLI command with model and effort flags', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');
  assert.equal(typeof harnessAdapters.formatDispatch, 'function');

  const taskContext = {
    taskId: 'task-1-impl',
    title: 'Implement Core Feature',
    role: 'implementation',
    promptFile: '.sdw/state/00078/task-task-1-impl.prompt.md',
    promptContent: 'Implement the feature as described.',
    model: 'flash',
    effort: 'low'
  };

  const dispatch = harnessAdapters.formatDispatch('antigravity', taskContext, {});
  assert.equal(dispatch.harness, 'antigravity');
  assert.equal(dispatch.mode, 'cli', 'Antigravity dispatch must be a cli envelope, not the retired invoke_subagent shape');
  assert.ok(dispatch.command, 'Must provide CLI command');
  assert.ok(dispatch.command.includes('agy -p'), `Command must invoke agy -p: ${dispatch.command}`);
  assert.ok(!dispatch.command.includes('invoke_subagent'), `Command must not use the retired invoke_subagent envelope: ${dispatch.command}`);
  assert.ok(dispatch.command.includes('--model flash'), `Command must carry the resolved model: ${dispatch.command}`);
  assert.ok(dispatch.command.includes('--effort low'), `Command must carry the resolved effort: ${dispatch.command}`);
  assert.equal(dispatch.model, 'flash', 'Envelope must record the resolved model');
  assert.equal(dispatch.effort, 'low', 'Envelope must record the resolved effort');
  const instruction = `Read ${taskContext.promptFile} and execute it exactly as written, then report back per its report contract.`;
  assert.ok(dispatch.command.includes(instruction),
    `Command must carry the shared prompt-file instruction: ${dispatch.command}`);
});

await parent.test('AC4 (extended for 00091 AC10, updated for 00421): OpenCode dispatch emits opencode CLI command with effort encoded in -m model#effort', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');

  const taskContext = {
    taskId: 'task-1-impl',
    title: 'Implement Core Feature',
    role: 'implementation',
    promptFile: '.sdw/state/00078/task-task-1-impl.prompt.md',
    promptContent: 'Implement the feature as described.',
    model: 'opencode/deepseek-v4.1-flash-free',
    effort: 'medium'
  };

  const dispatch = harnessAdapters.formatDispatch('opencode', taskContext, {});
  assert.equal(dispatch.harness, 'opencode');
  assert.equal(dispatch.mode, 'cli');
  assert.ok(dispatch.command, 'Must provide CLI command');
  assert.ok(dispatch.command.includes('opencode run'), `Command should invoke opencode run: ${dispatch.command}`);
  assert.ok(dispatch.command.includes('-m opencode/deepseek-v4.1-flash-free#medium'),
    `Command should carry the resolved effort inline in -m model#effort: ${dispatch.command}`);
  assert.ok(!dispatch.command.includes('--variant'),
    `Command must not use the invalid --variant flag: ${dispatch.command}`);
  assert.equal(dispatch.model, 'opencode/deepseek-v4.1-flash-free', 'Envelope must record the resolved model');
  assert.equal(dispatch.effort, 'medium', 'Envelope must record the resolved effort');
});

await parent.test('00421 AC2/AC3: opencode dispatch encodes effort in -m model#effort, preserves existing variant, and omits #default', () => {
  const withEffort = harnessAdapters.formatDispatch('opencode', {
    role: 'implementation',
    promptContent: 'Run the marker task and report.',
    model: 'opencode-go/muse-ember-1.1',
    effort: 'max'
  }, {});
  assert.ok(withEffort.command.includes('-m opencode-go/muse-ember-1.1#max'),
    `Command should encode effort inline: ${withEffort.command}`);
  assert.ok(!withEffort.command.includes('--variant'),
    `Command must not use --variant: ${withEffort.command}`);

  const preserved = harnessAdapters.formatDispatch('opencode', {
    role: 'implementation',
    promptContent: 'Run the marker task and report.',
    model: 'opencode-go/muse-ember-1.1#high',
    effort: 'max'
  }, {});
  assert.ok(preserved.command.includes('-m opencode-go/muse-ember-1.1#high'),
    `Existing variant must be preserved: ${preserved.command}`);
  assert.ok(!preserved.command.includes('#high#max') && !preserved.command.includes('--variant'),
    `Existing variant must not gain a duplicate suffix or --variant: ${preserved.command}`);

  const defaultEffort = harnessAdapters.formatDispatch('opencode', {
    role: 'implementation',
    promptContent: 'Run the marker task and report.',
    model: 'opencode-go/muse-ember-1.1',
    effort: 'default'
  }, {});
  assert.ok(defaultEffort.command.includes('-m opencode-go/muse-ember-1.1'),
    `Default effort must keep the plain model: ${defaultEffort.command}`);
  assert.ok(!defaultEffort.command.includes('#default') && !defaultEffort.command.includes('--variant'),
    `Default effort must not append #default or --variant: ${defaultEffort.command}`);
});

await parent.test('AC5 (updated for 00091 AC11): Claude Code dispatch emits claude -p CLI command with model flag', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');

  const taskContext = {
    taskId: 'task-1-impl',
    title: 'Implement Core Feature',
    role: 'implementation',
    promptFile: '.sdw/state/00078/task-task-1-impl.prompt.md',
    promptContent: 'Implement the feature as described.',
    model: 'claude-3-5-sonnet',
    effort: 'high'
  };

  const dispatch = harnessAdapters.formatDispatch('claude-code', taskContext, {});
  assert.equal(dispatch.harness, 'claude-code');
  assert.equal(dispatch.mode, 'cli', 'Claude Code dispatch must be a cli envelope, not the retired instruction shape');
  assert.ok(dispatch.command, 'Must provide CLI command');
  assert.ok(dispatch.command.includes('claude -p'), `Command must invoke claude -p: ${dispatch.command}`);
  assert.ok(!dispatch.command.includes('claude agent --prompt'),
    `Command must not use the retired claude agent --prompt shape: ${dispatch.command}`);
  assert.ok(!dispatch.command.includes('claude agent'), `Command must not use a claude agent subcommand: ${dispatch.command}`);
  assert.ok(dispatch.command.includes('--model claude-3-5-sonnet'),
    `Command should specify the resolved model: ${dispatch.command}`);
  assert.equal(dispatch.model, 'claude-3-5-sonnet', 'Envelope must record the resolved model');
  assert.equal(dispatch.effort, 'high', 'Envelope must record the resolved effort');
  const instruction = `Read ${taskContext.promptFile} and execute it exactly as written, then report back per its report contract.`;
  assert.ok(dispatch.command.includes(instruction),
    `Command must carry the shared prompt-file instruction: ${dispatch.command}`);
});

await parent.test('AC6: Configurable subagent model and effort defaults under harness.subagent in .sdw/config.json', () => {
  assert.ok(sdwConfig, 'sdw_config module must be available');

  // Default subagent settings
  const ws1 = setupWorkspace();
  const cfg1 = sdwConfig.loadConfig(ws1.tmpDir);
  assert.ok(cfg1.harness && cfg1.harness.subagent, 'harness.subagent must be defined');
  assert.equal(cfg1.harness.subagent.defaultModel, 'flash');
  assert.equal(cfg1.harness.subagent.defaultEffort, 'low');

  // Custom subagent settings
  const ws2 = setupWorkspace({
    harness: {
      adapter: 'antigravity',
      subagent: {
        defaultModel: 'pro',
        defaultEffort: 'medium'
      }
    }
  });
  const cfg2 = sdwConfig.loadConfig(ws2.tmpDir);
  assert.equal(cfg2.harness.subagent.defaultModel, 'pro');
  assert.equal(cfg2.harness.subagent.defaultEffort, 'medium');
});

await parent.test('AC7 (updated for 00091 AC10): Specification frontmatter model and effort override harness config defaults', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');

  const configDefaults = {
    adapter: 'antigravity',
    subagent: {
      defaultModel: 'flash',
      defaultEffort: 'low'
    }
  };

  // 1. Task without frontmatter override uses config defaults
  const taskNoOverride = {
    taskId: 'task-1-impl',
    role: 'implementation',
    promptFile: '.sdw/state/00078/task-task-1-impl.prompt.md',
    model: configDefaults.subagent.defaultModel,
    effort: configDefaults.subagent.defaultEffort
  };
  const dispatchDefault = harnessAdapters.formatDispatch('antigravity', taskNoOverride, {});
  assert.equal(dispatchDefault.harness, 'antigravity');
  assert.equal(dispatchDefault.mode, 'cli', 'Antigravity dispatch must use the refreshed cli shape (00091 AC10)');
  assert.equal(dispatchDefault.model, 'flash');
  assert.equal(dispatchDefault.effort, 'low');
  assert.ok(dispatchDefault.command.includes('--model flash'),
    `Default model must reach the agy command: ${dispatchDefault.command}`);
  assert.ok(dispatchDefault.command.includes('--effort low'),
    `Default effort must reach the agy command: ${dispatchDefault.command}`);

  // 2. Task with frontmatter overrides
  const frontmatterOverrides = {
    model: 'pro',
    effort: 'high'
  };
  const taskWithOverride = {
    taskId: 'task-1-impl',
    role: 'implementation',
    promptFile: '.sdw/state/00078/task-task-1-impl.prompt.md',
    model: frontmatterOverrides.model,
    effort: frontmatterOverrides.effort
  };
  const dispatchOverride = harnessAdapters.formatDispatch('antigravity', taskWithOverride, {});
  assert.equal(dispatchOverride.model, 'pro', 'Frontmatter model must override default');
  assert.equal(dispatchOverride.effort, 'high', 'Frontmatter effort must override default');
  assert.ok(dispatchOverride.command.includes('--model pro'),
    `Frontmatter model must reach the agy command: ${dispatchOverride.command}`);
  assert.ok(dispatchOverride.command.includes('--effort high'),
    `Frontmatter effort must reach the agy command: ${dispatchOverride.command}`);
});
});

test('00448 consolidated sdw_harness_adapters group 12 (8 cases)', async (parent) => {
await parent.test('AC8: Unrecognized harness adapter logs actionable warning and falls back to generic', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');

  const warnings = [];
  const originalWarn = console.warn;
  console.warn = (...args) => warnings.push(args.join(' '));

  try {
    const taskContext = {
      taskId: 'task-1-impl',
      role: 'implementation',
      promptFile: '.sdw/state/00078/task-task-1-impl.prompt.md'
    };
    const dispatch = harnessAdapters.formatDispatch('unsupported_harness_xyz', taskContext, {});
    assert.equal(dispatch.harness, 'generic', 'Must fall back to generic harness');
    assert.equal(dispatch.mode, 'instruction');
    assert.ok(dispatch.instruction.includes(taskContext.promptFile));
    assert.ok(warnings.some(w => w.includes('Unrecognized harness adapter') && w.includes('generic')),
      `Warning must be logged: ${JSON.stringify(warnings)}`);
  } finally {
    console.warn = originalWarn;
  }
});

await parent.test('AC8b: formatDispatch falls back to config.harness.subagent defaults when taskContext lacks overrides', () => {
  const config = {
    harness: {
      adapter: 'generic',
      subagent: {
        defaultModel: 'custom-model',
        defaultEffort: 'high'
      }
    }
  };

  const dispatch = harnessAdapters.formatDispatch('generic', { taskId: 'task-test' }, { config });
  assert.equal(dispatch.model, 'custom-model');
  assert.equal(dispatch.effort, 'high');
  assert.equal(dispatch.mode, 'instruction');
});

await parent.test('AC9: User confirmation modality selects based on active harness adapter', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');
  assert.equal(typeof harnessAdapters.formatConfirmation, 'function');

  // Antigravity selects ask_question modality
  const confAgy = harnessAdapters.formatConfirmation('antigravity', {
    question: 'Proceed with implementation?',
    options: ['Yes', 'No']
  });
  assert.equal(confAgy.harness, 'antigravity');
  assert.equal(confAgy.modality, 'ask_question');
  assert.equal(confAgy.question, 'Proceed with implementation?');

  // Generic / terminal selects readline modality
  const confGen = harnessAdapters.formatConfirmation('generic', {
    question: 'Proceed with implementation?'
  });
  assert.equal(confGen.harness, 'generic');
  assert.equal(confGen.modality, 'readline');
});

await parent.test('AC10: Harness configuration properties registered in .sdw/config.schema.json with validation rules', () => {
  const schemaPath = path.join(__dirname, '..', '.sdw', 'config.schema.json');
  assert.ok(fs.existsSync(schemaPath), 'config.schema.json must exist');
  const schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));

  assert.ok(schema.properties.harness, 'Schema must define harness property');
  assert.ok(schema.properties.harness.properties.adapter, 'Schema must define harness.adapter');
  // Spec 00133 AC6 supersedes the fixed 00078 adapter list: the enum is driven
  // by the adapter registry (canonical ids plus registered aliases), so this
  // legacy test only pins that the 00078 canonical values stay accepted. The
  // registry-driven enumeration is asserted by the 00133 AC6 tests below.
  const legacyCanonicalAdapters = ['auto', 'antigravity', 'claude-code', 'opencode', 'cursor', 'generic', 'dsh'];
  const schemaEnum = schema.properties.harness.properties.adapter.enum;
  for (const adapter of legacyCanonicalAdapters) {
    assert.ok(schemaEnum.includes(adapter), `Schema adapter enum must keep accepting "${adapter}"`);
  }
  assert.ok(schema.properties.harness.properties.subagent, 'Schema must define harness.subagent');

  // Also verify sdw_config.DEFAULT_SCHEMA has harness property
  assert.ok(sdwConfig.DEFAULT_SCHEMA.properties.harness, 'DEFAULT_SCHEMA must define harness property');
  const defaultEnum = sdwConfig.DEFAULT_SCHEMA.properties.harness.properties.adapter.enum;
  for (const adapter of legacyCanonicalAdapters) {
    assert.ok(defaultEnum.includes(adapter), `DEFAULT_SCHEMA adapter enum must keep accepting "${adapter}"`);
  }
});

await parent.test('AC11: Reference documentation defines harness adapter interface and dispatch protocol', () => {
  const root = path.resolve(__dirname, '..');
  
  // 1. orchestrator_protocol.md mentions harness adapters
  const orchProto = fs.readFileSync(path.join(root, 'skills', 'sdw-run', 'references', 'orchestrator_protocol.md'), 'utf8');
  assert.ok(/Harness Adapter Layer/i.test(orchProto) || /harness_adapters\.cjs/i.test(orchProto),
    'orchestrator_protocol.md must document Harness Adapter Layer');

  // 2. sdw-rules SKILL.md or references acknowledge agnosticism
  const sdwRules = fs.readFileSync(path.join(root, 'skills', 'sdw-rules', 'SKILL.md'), 'utf8');
  assert.ok(/agnostic/i.test(sdwRules) || /anti-overengineering/i.test(sdwRules),
    'sdw-rules must acknowledge agnosticism and simplicity');
});

await parent.test('AC12: Comprehensive automated unit test coverage for harness adapters', () => {
  assert.ok(harnessAdapters);
  assert.equal(typeof harnessAdapters.detectHarness, 'function');
  assert.equal(typeof harnessAdapters.formatDispatch, 'function');
  assert.equal(typeof harnessAdapters.formatConfirmation, 'function');
  assert.ok(Array.isArray(harnessAdapters.VALID_ADAPTERS));
});

await parent.test('AC13: sdw_run dispatchNextTask attaches harness dispatch envelope', () => {
  const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
  assert.equal(typeof sdwRun.dispatchNextTask, 'function');

  const ws = setupWorkspace({
    harness: {
      adapter: 'generic'
    }
  });

  const state = {
    runId: 'run-test-123',
    specSlug: 'test-spec',
    specPath: path.join(ws.tmpDir, '.sdw', 'specs', '00001-test.md'),
    steps: {
      4: {
        status: 'pending',
        tasks: {}
      }
    }
  };

  const dagPlan = {
    tasks: [
      {
        id: 'task-1-impl',
        role: 'implementation',
        title: 'Test Implementation Task',
        coveredAcs: ['AC1'],
        dependencies: []
      }
    ]
  };

  const result = sdwRun.dispatchNextTask({
    targetRoot: ws.tmpDir,
    state,
    dagPlan,
    specAcs: [{ id: 'AC1', text: 'Test AC' }],
    specSlug: 'test-spec',
    specPath: state.specPath,
    options: {}
  });

  assert.ok(result.ok, 'Dispatch must succeed');
  assert.ok(result.envelope.harness, 'Envelope must contain harness dispatch payload');
  assert.equal(result.envelope.harness.harness, 'generic');
  assert.equal(result.envelope.harness.mode, 'instruction');
});

// Spec 00091: dsh (DeepSeek Harness) adapter, AC1-AC5

await parent.test('00091 AC1: sdw-config validation accepts adapter "dsh" and both schema copies list it', () => {
  assert.ok(sdwConfig, 'sdw_config module must be available');
  assert.equal(typeof sdwConfig.validateConfigSchema, 'function');

  // sdw-config check passes with adapter: "dsh" (validateConfigSchema backs check)
  const accepted = sdwConfig.validateConfigSchema({
    specsDir: '{projectRoot}/.sdw/specs',
    harness: { adapter: 'dsh' }
  }, process.cwd());
  assert.equal(accepted.valid, true,
    `adapter "dsh" must pass config validation: ${JSON.stringify(accepted.errors)}`);
  assert.ok(!accepted.errors.some(e => e.includes('harness.adapter')),
    `No harness.adapter error expected for "dsh": ${JSON.stringify(accepted.errors)}`);

  // Loaded config carries the explicit dsh adapter
  const ws = setupWorkspace({ harness: { adapter: 'dsh' } });
  assert.equal(sdwConfig.loadConfig(ws.tmpDir).harness.adapter, 'dsh');

  // Both schema copies list "dsh" in the harness.adapter enum
  const root = path.resolve(__dirname, '..');
  const schemaCopies = [
    path.join(root, '.sdw', 'config.schema.json'),
    path.join(root, 'skills', 'sdw-config', 'references', 'config.schema.json')
  ];
  for (const schemaPath of schemaCopies) {
    const schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
    const adapterEnum = schema.properties.harness.properties.adapter.enum;
    assert.ok(Array.isArray(adapterEnum), `${schemaPath} must define harness.adapter enum`);
    assert.ok(adapterEnum.includes('dsh'), `${schemaPath} adapter enum must include "dsh": ${JSON.stringify(adapterEnum)}`);
  }

  // Embedded DEFAULT_SCHEMA stays in sync with the schema copies
  const defaultEnum = sdwConfig.DEFAULT_SCHEMA.properties.harness.properties.adapter.enum;
  assert.ok(defaultEnum.includes('dsh'), `DEFAULT_SCHEMA adapter enum must include "dsh": ${JSON.stringify(defaultEnum)}`);

  // Input rejection: values outside the enum are still rejected descriptively
  const rejected = sdwConfig.validateConfigSchema({
    specsDir: '{projectRoot}/.sdw/specs',
    harness: { adapter: 'not-a-harness' }
  }, process.cwd());
  assert.equal(rejected.valid, false, 'Unknown harness.adapter must be rejected');
  assert.ok(rejected.errors.some(e => e.includes('harness.adapter')),
    `Rejection must name harness.adapter: ${JSON.stringify(rejected.errors)}`);
});
});

test('00448 consolidated sdw_harness_adapters group 11 (8 cases)', async (parent) => {
await parent.test('00091 AC2: auto detection returns dsh for DSH_USER_AGENT_SUFFIX with dsh-profile/ prefix', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');
  assert.equal(typeof harnessAdapters.detectHarness, 'function');

  assert.equal(harnessAdapters.detectHarness({ DSH_USER_AGENT_SUFFIX: 'dsh-profile/headless' }), 'dsh');
  assert.equal(harnessAdapters.detectHarness({ DSH_USER_AGENT_SUFFIX: 'dsh-profile/web' }), 'dsh');
  assert.equal(harnessAdapters.detectHarness({ DSH_USER_AGENT_SUFFIX: 'dsh-profile/tui' }), 'dsh');

  // adapter "auto" dispatch routes through detection to the dsh envelope
  const dispatch = harnessAdapters.formatDispatch('auto', {
    taskId: 'task-1-test',
    role: 'implementation',
    promptFile: '.sdw/state/00091/task-task-1-test.prompt.md',
    model: 'dsh-test-model',
    effort: 'medium'
  }, { env: { DSH_USER_AGENT_SUFFIX: 'dsh-profile/headless' } });
  assert.equal(dispatch.harness, 'dsh', 'auto with dsh-profile marker must dispatch as dsh');
  assert.equal(dispatch.mode, 'cli');
});

await parent.test('00091 AC3 (updated for 00515 AC3): dsh install markers alone resolve generic without session evidence', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');

  // Spec 00515 AC3: filesystem install markers alone never identify an active host session.
  const fakeHome = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-fake-dsh-home-'));
  fs.mkdirSync(path.join(fakeHome, '.dsh', 'profiles', 'headless'), { recursive: true });
  assert.equal(harnessAdapters.detectHarness({ HOME: fakeHome }), 'generic');
  assert.equal(harnessAdapters.detectHarness({}, { homedir: fakeHome }), 'generic');
  assert.equal(harnessAdapters.detectHarness({ HOME: fakeHome, DSH_HOME: path.join(fakeHome, '.dsh') }), 'generic');

  // A home without any dsh marker keeps the exact generic fallback
  const bareHome = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-bare-dsh-home-'));
  assert.equal(harnessAdapters.detectHarness({ HOME: bareHome }), 'generic');

  // Marker present but lacking the exact dsh-profile/ prefix must not detect dsh
  for (const suffix of ['', 'dsh-profile', 'prefix-dsh-profile/headless', 'other-profile/headless', 'DSH-PROFILE/headless']) {
    assert.equal(
      harnessAdapters.detectHarness({ DSH_USER_AGENT_SUFFIX: suffix, HOME: bareHome }),
      'generic',
      `DSH_USER_AGENT_SUFFIX "${suffix}" must not detect dsh`);
  }

  // Non-string marker value lacks the prefix and must not detect or crash
  assert.equal(harnessAdapters.detectHarness({ DSH_USER_AGENT_SUFFIX: 123, HOME: bareHome }), 'generic');
});

await parent.test('00091 AC4: dsh dispatch emits cli envelope starting with "dsh headless " carrying shared prompt text', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');
  assert.equal(typeof harnessAdapters.formatDispatch, 'function');

  // Prompt file exists: shared prompt-file instruction text is carried
  const promptFile = '.sdw/state/00091/task-task-1-test.prompt.md';
  const instruction = `Read ${promptFile} and execute it exactly as written, then report back per its report contract.`;
  const withFile = harnessAdapters.formatDispatch('dsh', {
    taskId: 'task-1-test',
    role: 'implementation',
    promptFile,
    promptContent: 'Prompt content that must yield to the prompt-file instruction.',
    model: 'dsh-test-model',
    effort: 'medium'
  }, {});
  assert.equal(withFile.harness, 'dsh');
  assert.equal(withFile.mode, 'cli');
  assert.ok(withFile.command, 'dsh dispatch must provide a CLI command');
  assert.ok(withFile.command.startsWith('dsh headless '),
    `Command must start with "dsh headless ": ${withFile.command}`);
  assert.ok(withFile.command.includes(instruction),
    `Command must carry the prompt-file instruction: ${withFile.command}`);

  // No prompt file: provided prompt content is carried verbatim
  const promptContent = 'Execute the dsh dispatch check ZZMARKER and report back.';
  const withoutFile = harnessAdapters.formatDispatch('dsh', {
    taskId: 'task-1-test',
    role: 'implementation',
    promptContent,
    model: 'dsh-test-model',
    effort: 'medium'
  }, {});
  assert.equal(withoutFile.harness, 'dsh');
  assert.equal(withoutFile.mode, 'cli');
  assert.ok(withoutFile.command.startsWith('dsh headless '),
    `Command must start with "dsh headless ": ${withoutFile.command}`);
  assert.ok(withoutFile.command.includes(promptContent),
    `Command must carry the provided prompt content: ${withoutFile.command}`);
});

await parent.test('00091 AC5: dsh envelope records resolved model and effort without passing model as a CLI flag token', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');

  const dispatch = harnessAdapters.formatDispatch('dsh', {
    taskId: 'task-1-test',
    role: 'implementation',
    promptFile: '.sdw/state/00091/task-task-1-test.prompt.md',
    model: 'dsh-test-model-xyz',
    effort: 'high'
  }, {});

  assert.equal(dispatch.harness, 'dsh');
  assert.equal(dispatch.model, 'dsh-test-model-xyz', 'Envelope must record the resolved model');
  assert.equal(dispatch.effort, 'high', 'Envelope must record the resolved effort');
  assert.ok(dispatch.command, 'dsh dispatch must provide a CLI command');
  assert.ok(!dispatch.command.includes('-m dsh-test-model-xyz'),
    `Model must not be passed as a -m flag token: ${dispatch.command}`);
  assert.ok(!dispatch.command.includes('--model dsh-test-model-xyz'),
    `Model must not be passed as a --model flag token: ${dispatch.command}`);
  assert.ok(!dispatch.command.includes('dsh-test-model-xyz'),
    `Resolved model must not appear as a CLI flag token in the command: ${dispatch.command}`);
});

await parent.test('00091 AC6: existing detection precedence unchanged, dsh inserted after antigravity, generic fallthrough, invalid adapter warns and falls back', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');
  assert.equal(typeof harnessAdapters.detectHarness, 'function');

  const dshEnv = { DSH_USER_AGENT_SUFFIX: 'dsh-profile/headless' };
  const emptyHome = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-empty-home-'));

  // Antigravity wins over every later marker, including the dsh marker
  assert.equal(harnessAdapters.detectHarness({ HOME: emptyHome, ANTIGRAVITY_APP: '1', ...dshEnv }), 'antigravity');
  assert.equal(harnessAdapters.detectHarness({ HOME: emptyHome, AGY_SESSION_ID: 's-1', ...dshEnv }), 'antigravity');
  assert.equal(harnessAdapters.detectHarness({
    HOME: emptyHome, ANTIGRAVITY_APP: '1', CLAUDE_CODE: '1', OPENCODE_RUN: '1',
    CURSOR_PROJECT_DIR: '/project', ...dshEnv
  }), 'antigravity');

  // Spec 00515 AC3: filesystem marker alone does not override active dsh session marker
  const agyHome = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-agy-home-'));
  fs.mkdirSync(path.join(agyHome, '.gemini', 'antigravity'), { recursive: true });
  assert.equal(harnessAdapters.detectHarness({ HOME: agyHome, ...dshEnv }), 'dsh');
  assert.equal(harnessAdapters.detectHarness({ ...dshEnv }, { homedir: agyHome }), 'dsh');

  // dsh is inserted after antigravity and before claude-code/opencode/cursor
  assert.equal(harnessAdapters.detectHarness({ HOME: emptyHome, ...dshEnv, CLAUDE_CODE: '1' }), 'dsh');
  assert.equal(harnessAdapters.detectHarness({ HOME: emptyHome, ...dshEnv, CLAUDE_PROJECT_DIR: '/project' }), 'dsh');
  assert.equal(harnessAdapters.detectHarness({ HOME: emptyHome, ...dshEnv, OPENCODE_RUN: '1' }), 'dsh');
  assert.equal(harnessAdapters.detectHarness({ HOME: emptyHome, ...dshEnv, OPENCODE_API_KEY: 'k' }), 'dsh');
  assert.equal(harnessAdapters.detectHarness({ HOME: emptyHome, ...dshEnv, CURSOR_PROJECT_DIR: '/project' }), 'dsh');

  // Precedence among the pre-existing markers is unchanged
  assert.equal(harnessAdapters.detectHarness({ HOME: emptyHome, CLAUDE_CODE: '1', OPENCODE_RUN: '1' }), 'claude-code');
  assert.equal(harnessAdapters.detectHarness({ HOME: emptyHome, CLAUDE_PROJECT_DIR: '/p', OPENCODE_API_KEY: 'k' }), 'claude-code');
  assert.equal(harnessAdapters.detectHarness({ HOME: emptyHome, CLAUDE_CODE: '1', CURSOR_PROJECT_DIR: '/p' }), 'claude-code');
  // The cursor-over-opencode collision order asserted here until spec 00133
  // superseded it (00133 AC3 owns the collision fixture and diagnostics note).

  // Generic fallthrough when no marker matches
  assert.equal(harnessAdapters.detectHarness({ HOME: emptyHome }), 'generic');
  assert.equal(harnessAdapters.detectHarness({ HOME: emptyHome, SOME_OTHER_VAR: 'value' }), 'generic');

  // Unrecognized adapter value warns and falls back to generic (input rejection)
  const warnings = [];
  const originalWarn = console.warn;
  console.warn = (...args) => warnings.push(args.join(' '));
  try {
    const dispatch = harnessAdapters.formatDispatch('unsupported_harness_xyz', {
      taskId: 'task-1-test',
      role: 'implementation',
      promptFile: '.sdw/state/00091/task-task-1-test.prompt.md'
    }, {});
    assert.equal(dispatch.harness, 'generic', 'Unrecognized adapter must fall back to generic');
    assert.equal(dispatch.mode, 'instruction');
    assert.ok(warnings.some(w => w.includes('Unrecognized harness adapter') && w.includes('generic')),
      `Warning must be logged: ${JSON.stringify(warnings)}`);
  } finally {
    console.warn = originalWarn;
  }
});

await parent.test('00091 AC7: dsh confirmation modality resolves like generic (readline)', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');
  assert.equal(typeof harnessAdapters.formatConfirmation, 'function');

  const dshConf = harnessAdapters.formatConfirmation('dsh', { question: 'Proceed with implementation?' });
  assert.equal(dshConf.harness, 'dsh');
  assert.equal(dshConf.modality, 'readline', 'dsh must join the readline confirmation group');

  const genericConf = harnessAdapters.formatConfirmation('generic', { question: 'Proceed with implementation?' });
  assert.equal(genericConf.harness, 'generic');
  assert.equal(genericConf.modality, 'readline');
  assert.equal(dshConf.modality, genericConf.modality, 'dsh modality must resolve to the same default as generic');

  // Antigravity keeps its ask_question modality (unchanged)
  const agyConf = harnessAdapters.formatConfirmation('antigravity', { question: 'Proceed?' });
  assert.equal(agyConf.harness, 'antigravity');
  assert.equal(agyConf.modality, 'ask_question');
});

await parent.test('00091 AC8: absent harness defaults adapter to auto and scaffolded default config passes validation', () => {
  assert.ok(sdwConfig, 'sdw_config module must be available');
  assert.equal(typeof sdwConfig.validateConfigSchema, 'function');

  // Config file without a harness key loads with adapter "auto"
  const ws = setupWorkspace();
  const rawConfig = JSON.parse(fs.readFileSync(path.join(ws.sdwDir, 'config.json'), 'utf8'));
  assert.ok(!('harness' in rawConfig), 'Fixture config must omit the harness key');
  const cfg = sdwConfig.loadConfig(ws.tmpDir);
  assert.ok(cfg.harness, 'Loaded config must populate harness defaults');
  assert.equal(cfg.harness.adapter, 'auto', 'Absent harness must default adapter to auto');

  // A config without harness passes schema validation (the check behind sdw-config check)
  const absent = sdwConfig.validateConfigSchema({
    specsDir: '{projectRoot}/.sdw/specs',
    stateDir: '{projectRoot}/.sdw/state'
  }, process.cwd());
  assert.equal(absent.valid, true, `Config without harness must pass validation: ${JSON.stringify(absent.errors)}`);

  // The scaffolded default configuration passes sdw-config check validation
  const scaffolded = JSON.parse(JSON.stringify(sdwConfig.DEFAULT_CONFIG));
  assert.equal(scaffolded.harness.adapter, 'auto', 'Scaffolded default adapter must be auto');
  const checked = sdwConfig.validateConfigSchema(scaffolded, process.cwd());
  assert.equal(checked.valid, true, `Scaffolded default config must pass validation: ${JSON.stringify(checked.errors)}`);
});

await parent.test('00091 AC9: FEATURES.md enumerates dsh with its marker and the refreshed dispatch shapes', () => {
  const root = path.resolve(__dirname, '..');
  const featuresPath = path.join(root, 'FEATURES.md');
  assert.ok(fs.existsSync(featuresPath), 'FEATURES.md must exist');
  const features = fs.readFileSync(featuresPath, 'utf8');

  assert.ok(/\bdsh\b/.test(features), 'FEATURES.md must enumerate the dsh adapter');
  assert.ok(features.includes('DSH_USER_AGENT_SUFFIX'),
    'FEATURES.md must name the DSH_USER_AGENT_SUFFIX detection marker');
  assert.ok(features.includes('dsh headless'),
    'FEATURES.md must name the dsh headless dispatch shape');
  assert.ok(features.includes('opencode run --auto -m <model>#<effort>'),
    'FEATURES.md must name the opencode run --auto -m <model>#<effort> dispatch shape');
  assert.ok(!features.includes('--variant'),
    'FEATURES.md must not claim the stale opencode run --variant shape (00433)');
  const protocolPath = path.join(root, 'skills', 'sdw-run', 'references', 'orchestrator_protocol.md');
  const protocol = fs.readFileSync(protocolPath, 'utf8');
  assert.ok(protocol.includes('opencode run --auto -m <model>#<effort>'),
    'orchestrator_protocol.md must name the opencode run --auto -m <model>#<effort> shape');
  assert.ok(!protocol.includes('--variant'),
    'orchestrator_protocol.md must not list the stale --variant flag for opencode (00433)');
  assert.ok(features.includes('claude -p'),
    'FEATURES.md must name the refreshed claude-code dispatch shape');
  assert.ok(features.includes('agent -p --trust --force'),
    'FEATURES.md must name the refreshed cursor dispatch shape');
  assert.ok(features.includes('agy -p --effort'),
    'FEATURES.md must name the refreshed antigravity dispatch shape');
});
});

test('00448 consolidated sdw_harness_adapters group 10 (3 cases)', async (parent) => {
await parent.test('00091 AC10 (updated for 00421): opencode -m model#effort and antigravity agy -p --effort refresh, with current/absent model omission', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');

  // opencode: model "current" omits -m, so there is no model reference to suffix and no --variant
  const ocCurrent = harnessAdapters.formatDispatch('opencode', {
    taskId: 'task-2-test',
    role: 'implementation',
    promptContent: 'Run the marker task and report.',
    model: 'current',
    effort: 'medium'
  }, {});
  assert.equal(ocCurrent.harness, 'opencode');
  assert.equal(ocCurrent.mode, 'cli');
  assert.ok(ocCurrent.command.includes('opencode run'), `Command must invoke opencode run: ${ocCurrent.command}`);
  assert.ok(!/\s-m\s/.test(ocCurrent.command), `Model "current" must omit the -m flag: ${ocCurrent.command}`);
  assert.ok(!ocCurrent.command.includes('current'), `Sentinel "current" must not leak into the command: ${ocCurrent.command}`);
  assert.ok(!ocCurrent.command.includes('--variant'),
    `Command must not use --variant: ${ocCurrent.command}`);

  // opencode: absent model resolves to current and likewise omits -m
  const ocAbsent = harnessAdapters.formatDispatch('opencode', {
    taskId: 'task-2-test',
    role: 'implementation',
    promptContent: 'Run the marker task and report.',
    effort: 'high'
  }, { config: {} });
  assert.equal(ocAbsent.mode, 'cli');
  assert.ok(!/\s-m\s/.test(ocAbsent.command), `Absent model must omit the -m flag: ${ocAbsent.command}`);
  assert.ok(!ocAbsent.command.includes('--variant'),
    `Command must not use --variant: ${ocAbsent.command}`);

  // opencode: an invalid effort is omitted instead of being suffixed to -m
  const ocInvalidEffort = harnessAdapters.formatDispatch('opencode', {
    taskId: 'task-2-test',
    role: 'implementation',
    promptContent: 'Run the marker task and report.',
    model: 'opencode/deepseek-v4.1-flash-free',
    effort: 'ultra'
  }, {});
  assert.ok(ocInvalidEffort.command.includes('-m opencode/deepseek-v4.1-flash-free'),
    `Concrete model must ride -m: ${ocInvalidEffort.command}`);
  assert.ok(!ocInvalidEffort.command.includes('#ultra') && !ocInvalidEffort.command.includes('--variant'),
    `Invalid effort must be omitted from the command: ${ocInvalidEffort.command}`);

  // antigravity: cli-mode agy -p, model "current" omits --model, valid effort rides --effort
  const agyCurrent = harnessAdapters.formatDispatch('antigravity', {
    taskId: 'task-2-test',
    role: 'implementation',
    promptContent: 'Run the marker task and report.',
    model: 'current',
    effort: 'high'
  }, {});
  assert.equal(agyCurrent.harness, 'antigravity');
  assert.equal(agyCurrent.mode, 'cli');
  assert.ok(agyCurrent.command, 'Antigravity dispatch must provide a CLI command');
  assert.ok(agyCurrent.command.includes('agy -p'), `Command must invoke agy -p: ${agyCurrent.command}`);
  assert.ok(!agyCurrent.command.includes('--model'), `Model "current" must omit --model: ${agyCurrent.command}`);
  assert.ok(!agyCurrent.command.includes('current'), `Sentinel "current" must not leak into the command: ${agyCurrent.command}`);
  assert.ok(agyCurrent.command.includes('--effort high'),
    `Resolved valid effort must ride --effort: ${agyCurrent.command}`);

  // antigravity: absent model likewise omits --model
  const agyAbsent = harnessAdapters.formatDispatch('antigravity', {
    taskId: 'task-2-test',
    role: 'implementation',
    promptContent: 'Run the marker task and report.',
    effort: 'low'
  }, { config: {} });
  assert.equal(agyAbsent.mode, 'cli');
  assert.ok(!agyAbsent.command.includes('--model'), `Absent model must omit --model: ${agyAbsent.command}`);
  assert.ok(agyAbsent.command.includes('--effort low'),
    `Resolved valid effort must ride --effort: ${agyAbsent.command}`);

  // antigravity: an invalid effort is omitted instead of riding --effort
  const agyInvalidEffort = harnessAdapters.formatDispatch('antigravity', {
    taskId: 'task-2-test',
    role: 'implementation',
    promptContent: 'Run the marker task and report.',
    model: 'flash',
    effort: 'ultra'
  }, {});
  assert.ok(agyInvalidEffort.command.includes('--model flash'),
    `Concrete model must ride --model: ${agyInvalidEffort.command}`);
  assert.ok(!agyInvalidEffort.command.includes('--effort'),
    `Invalid effort must be omitted from the command: ${agyInvalidEffort.command}`);
});

await parent.test('00091 AC11: claude-code emits claude -p and cursor emits agent -p --trust --force, omitting --model for current', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');

  // claude-code: cli-mode claude -p, model "current" omits --model
  const claudeCurrent = harnessAdapters.formatDispatch('claude-code', {
    taskId: 'task-2-test',
    role: 'implementation',
    promptContent: 'Run the marker task and report.',
    model: 'current',
    effort: 'high'
  }, {});
  assert.equal(claudeCurrent.harness, 'claude-code');
  assert.equal(claudeCurrent.mode, 'cli');
  assert.ok(claudeCurrent.command, 'Claude Code dispatch must provide a CLI command');
  assert.ok(claudeCurrent.command.includes('claude -p'), `Command must invoke claude -p: ${claudeCurrent.command}`);
  assert.ok(!claudeCurrent.command.includes('claude agent'), `Command must not use a claude agent subcommand: ${claudeCurrent.command}`);
  assert.ok(!claudeCurrent.command.includes('--model'), `Model "current" must omit --model: ${claudeCurrent.command}`);
  assert.ok(!claudeCurrent.command.includes('current'), `Sentinel "current" must not leak into the command: ${claudeCurrent.command}`);
  assert.equal(claudeCurrent.model, 'current', 'Envelope must record the resolved model');
  assert.equal(claudeCurrent.effort, 'high', 'Envelope must record the resolved effort');

  // claude-code: concrete model rides --model
  const claudeConcrete = harnessAdapters.formatDispatch('claude-code', {
    taskId: 'task-2-test',
    role: 'implementation',
    promptContent: 'Run the marker task and report.',
    model: 'claude-3-5-sonnet',
    effort: 'low'
  }, {});
  assert.equal(claudeConcrete.mode, 'cli');
  assert.ok(claudeConcrete.command.includes('claude -p'), `Command must invoke claude -p: ${claudeConcrete.command}`);
  assert.ok(claudeConcrete.command.includes('--model claude-3-5-sonnet'),
    `Concrete model must ride --model: ${claudeConcrete.command}`);

  // cursor: cli-mode agent -p --trust --force, model "current" omits --model
  const cursorCurrent = harnessAdapters.formatDispatch('cursor', {
    taskId: 'task-2-test',
    role: 'implementation',
    promptContent: 'Run the marker task and report.',
    model: 'current',
    effort: 'medium'
  }, {});
  assert.equal(cursorCurrent.harness, 'cursor');
  assert.equal(cursorCurrent.mode, 'cli');
  assert.ok(cursorCurrent.command, 'Cursor dispatch must provide a CLI command');
  assert.ok(cursorCurrent.command.includes('agent -p --trust --force'),
    `Command must invoke agent -p --trust --force: ${cursorCurrent.command}`);
  assert.ok(!cursorCurrent.command.includes('--model'), `Model "current" must omit --model: ${cursorCurrent.command}`);
  assert.ok(!cursorCurrent.command.includes('current'), `Sentinel "current" must not leak into the command: ${cursorCurrent.command}`);
  assert.equal(cursorCurrent.model, 'current', 'Envelope must record the resolved model');
  assert.equal(cursorCurrent.effort, 'medium', 'Envelope must record the resolved effort');

  // cursor: concrete model rides --model alongside the trust/force flags
  const cursorConcrete = harnessAdapters.formatDispatch('cursor', {
    taskId: 'task-2-test',
    role: 'implementation',
    promptContent: 'Run the marker task and report.',
    model: 'cursor-model-xyz',
    effort: 'low'
  }, {});
  assert.equal(cursorConcrete.mode, 'cli');
  assert.ok(cursorConcrete.command.includes('agent -p --trust --force'),
    `Command must invoke agent -p --trust --force: ${cursorConcrete.command}`);
  assert.ok(cursorConcrete.command.includes('--model cursor-model-xyz'),
    `Concrete model must ride --model: ${cursorConcrete.command}`);
});

await parent.test('00091 AC12: every cli-mode adapter embeds the shared prompt instruction and shell-escapes embedded double quotes', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');

  const cliAdapters = ['opencode', 'claude-code', 'cursor', 'antigravity', 'dsh'];
  const promptFile = '.sdw/state/00091/task-task-2-test.prompt.md';
  const instruction = `Read ${promptFile} and execute it exactly as written, then report back per its report contract.`;

  for (const adapter of cliAdapters) {
    // Prompt file set: the shared instruction text replaces the bare prompt-file path
    const withFile = harnessAdapters.formatDispatch(adapter, {
      taskId: 'task-2-test',
      role: 'implementation',
      promptFile,
      promptContent: 'Prompt content that must yield to the prompt-file instruction.',
      model: 'some-model-xyz',
      effort: 'medium'
    }, {});
    assert.equal(withFile.harness, adapter);
    assert.equal(withFile.mode, 'cli', `${adapter} dispatch must be cli-mode`);
    assert.ok(withFile.command, `${adapter} dispatch must provide a CLI command`);
    assert.ok(withFile.command.includes(instruction),
      `${adapter} command must embed the shared prompt instruction: ${withFile.command}`);
    assert.ok(!withFile.command.includes(`"${promptFile}"`),
      `${adapter} command must not pass the bare prompt-file path as the message: ${withFile.command}`);

    // Double quote, backslash, dollar and backtick inside promptContent
    // arrive shell-escaped in the command
    const quoted = harnessAdapters.formatDispatch(adapter, {
      taskId: 'task-2-test',
      role: 'implementation',
      promptContent: 'Say "hello" \\world $HOME `tick` ZZMARKER and report back.',
      model: 'some-model-xyz',
      effort: 'medium'
    }, {});
    assert.equal(quoted.mode, 'cli', `${adapter} dispatch must be cli-mode`);
    assert.ok(quoted.command, `${adapter} dispatch must provide a CLI command`);
    assert.ok(quoted.command.includes('\\"hello\\"'),
      `${adapter} command must shell-escape embedded double quotes: ${quoted.command}`);
    assert.ok(!quoted.command.includes('"hello"'),
      `${adapter} command must not leak unescaped double quotes: ${quoted.command}`);
    assert.ok(quoted.command.includes('\\\\world'),
      `${adapter} command must shell-escape embedded backslashes: ${quoted.command}`);
    assert.ok(quoted.command.includes('\\$HOME'),
      `${adapter} command must shell-escape dollar expansions: ${quoted.command}`);
    assert.ok(quoted.command.includes('\\`tick\\`'),
      `${adapter} command must shell-escape backticks: ${quoted.command}`);
  }
});
});

// Spec 00133: one declarative adapter registry drives alias resolution (AC1)
// and per-adapter marker detection (AC2).

const PROMPT_FILE_00133 = '.sdw/state/00133/task-task-1-test.prompt.md';

function isolatedHome(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

// Neutral environment (00406): shared-helper clean env with an empty HOME
// plus a matching XDG_CONFIG_HOME, so no ambient filesystem marker
// (~/.gemini/antigravity, ~/.dsh/profiles, ~/.config/muse) can leak into
// a detection case.
function neutralEnv(home) {
  return cleanHarnessEnv({}, { home });
}

function dispatchWith(adapterName, env) {
  const warnings = [];
  const originalWarn = console.warn;
  console.warn = (...args) => warnings.push(args.join(' '));
  try {
    const envelope = harnessAdapters.formatDispatch(adapterName, {
      taskId: 'task-1-test',
      role: 'implementation',
      promptFile: PROMPT_FILE_00133
    }, { env });
    return { envelope, warnings };
  } finally {
    console.warn = originalWarn;
  }
}

test('00448 consolidated sdw_harness_adapters group 9 (5 cases)', async (parent) => {
await parent.test('00133 AC1: canonical ids and registered aliases resolve to the documented canonical adapter', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');
  assert.equal(typeof harnessAdapters.formatDispatch, 'function');

  const env = neutralEnv(isolatedHome('sdw-00133-alias-home-'));
  const documentedNames = [
    ['agy', 'antigravity'],
    ['antigravity', 'antigravity'],
    ['dsh', 'dsh'],
    ['deepseek-harness', 'dsh'],
    ['muse', 'muse'],
    ['meta-muse', 'muse'],
    ['grok', 'cursor'],
    ['cursor', 'cursor'],
    ['cursor-cli', 'cursor'],
    ['cursor-sdk', 'cursor-sdk'],
    ['cursor-sdk-engine', 'cursor-sdk'],
    ['opencode', 'opencode'],
    ['opencode2', 'opencode'],
    ['claude', 'claude-code'],
    ['claude-code', 'claude-code'],
    ['unknown', 'generic'],
    ['generic', 'generic']
  ];

  for (const [name, canonical] of documentedNames) {
    const resolved = dispatchWith(name, env);
    assert.equal(resolved.envelope.harness, canonical,
      `"${name}" must resolve to the documented canonical adapter "${canonical}"`);
    assert.equal(resolved.warnings.filter(w => w.includes('Unrecognized harness adapter')).length, 0,
      `"${name}" is a registered name and must not warn as unrecognized: ${JSON.stringify(resolved.warnings)}`);
  }

  // Alias resolution is not a rename-only shim: an alias dispatches with the
  // exact envelope of its canonical id.
  for (const [name, canonical] of documentedNames) {
    if (name === canonical) continue;
    assert.deepEqual(dispatchWith(name, env).envelope, dispatchWith(canonical, env).envelope,
      `"${name}" must dispatch exactly like the canonical "${canonical}"`);
  }
});

await parent.test('00133 AC1: the cursor-sdk review engine named by the code-review workflow resolves to the cursor-sdk adapter', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');

  // Named consumer outside this spec's files: the review workflow already
  // selects the cursor-sdk engine through SDW_CODE_REVIEW_ENGINE.
  const workflowPath = path.join(__dirname, '..', '.github', 'workflows', 'agentic-code-review.yml');
  const workflow = fs.readFileSync(workflowPath, 'utf8');
  assert.ok(/SDW_CODE_REVIEW_ENGINE/.test(workflow) && /cursor-sdk/.test(workflow),
    'agentic-code-review.yml must keep naming the cursor-sdk engine');

  const resolved = dispatchWith('cursor-sdk', neutralEnv(isolatedHome('sdw-00133-consumer-home-')));
  assert.equal(resolved.envelope.harness, 'cursor-sdk',
    'The cursor-sdk engine id must resolve to the cursor-sdk adapter, not cursor or generic');
  assert.equal(resolved.envelope.mode, 'instruction',
    'cursor-sdk has no CLI binary, so its documented envelope is instruction-mode');
});

await parent.test('00133 AC1: an unregistered adapter name falls back to the exact generic envelope with a warning', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');

  const resolved = dispatchWith('not-a-registered-harness', neutralEnv(isolatedHome('sdw-00133-invalid-home-')));
  assert.equal(resolved.envelope.harness, 'generic', 'An unregistered adapter name must fall back to generic');
  assert.equal(resolved.envelope.mode, 'instruction', 'The generic fallback must be instruction-mode');
  assert.ok(resolved.envelope.instruction.includes(PROMPT_FILE_00133),
    `The generic fallback must carry the prompt file: ${resolved.envelope.instruction}`);
  assert.ok(resolved.warnings.some(w => w.includes('Unrecognized harness adapter') && w.includes('not-a-registered-harness')),
    `The rejection must be reported descriptively: ${JSON.stringify(resolved.warnings)}`);
});

await parent.test('00133 AC2: each adapter is detected from only its own environment markers', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');
  assert.equal(typeof harnessAdapters.detectHarness, 'function');

  const env = neutralEnv(isolatedHome('sdw-00133-detect-env-home-'));
  const markerCases = [
    { adapter: 'antigravity', marker: { ANTIGRAVITY_APP: '1' }, label: 'ANTIGRAVITY_APP' },
    { adapter: 'generic', marker: { ANTIGRAVITY_WORKSPACE: '/ws' }, label: 'ambient ANTIGRAVITY_WORKSPACE' },
    { adapter: 'antigravity', marker: { AGY_SESSION_ID: 'session-123' }, label: 'AGY_SESSION_ID' },
    { adapter: 'generic', marker: { AGY_PROFILE: 'headless' }, label: 'ambient AGY_PROFILE' },
    { adapter: 'dsh', marker: { DSH_USER_AGENT_SUFFIX: 'dsh-profile/headless' }, label: 'DSH_USER_AGENT_SUFFIX' },
    { adapter: 'claude-code', marker: { CLAUDE_CODE: '1' }, label: 'CLAUDE_CODE' },
    { adapter: 'claude-code', marker: { CLAUDE_PROJECT_DIR: '/project' }, label: 'CLAUDE_PROJECT_DIR' },
    { adapter: 'generic', marker: { CLAUDE_SESSION: 'session-123' }, label: 'ambient CLAUDE_SESSION' },
    { adapter: 'cursor-sdk', marker: { CURSOR_SDK_TOKEN: 'sdk-token' }, label: 'CURSOR_SDK_* prefix' },
    { adapter: 'cursor', marker: { CURSOR_PROJECT_DIR: '/project' }, label: 'CURSOR_PROJECT_DIR' },
    { adapter: 'generic', marker: { CURSOR_AGENT_ID: 'agent-1' }, label: 'ambient CURSOR_AGENT_ID' },
    { adapter: 'cursor', marker: { GROK_SESSION: 'grok-session' }, label: 'GROK_* prefix' },
    { adapter: 'generic', marker: { OPENCODE_API_KEY: 'key' }, label: 'ambient OPENCODE_API_KEY' },
    { adapter: 'opencode', marker: { OPENCODE_RUN: '1' }, label: 'OPENCODE_RUN' },
    { adapter: 'generic', marker: { OPENCODE_EXTRA_FLAG: '1' }, label: 'ambient OPENCODE_EXTRA_FLAG' },
    { adapter: 'generic', marker: { MUSE_MODEL: 'muse-model' }, label: 'ambient MUSE_MODEL' }
  ];

  for (const { adapter, marker, label } of markerCases) {
    const detected = harnessAdapters.detectHarness({ ...env, ...marker });
    assert.equal(detected, adapter,
      `Only ${label} (${Object.keys(marker).join(', ')}) must detect "${adapter}"`);
  }
});

await parent.test('00133 AC2 (updated for 00515 AC3): filesystem install markers alone resolve generic', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');

  const homeWith = (prefix, relPath) => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
    if (relPath) fs.mkdirSync(path.join(home, relPath), { recursive: true });
    return home;
  };

  // Spec 00515 AC3: filesystem install markers alone resolve generic (no session evidence)
  const agyHome = homeWith('sdw-00133-agy-home-', path.join('.gemini', 'antigravity'));
  assert.equal(harnessAdapters.detectHarness(neutralEnv(agyHome)), 'generic',
    '~/.gemini/antigravity alone must resolve generic');

  const dshHome = homeWith('sdw-00133-dsh-home-', path.join('.dsh', 'profiles'));
  assert.equal(harnessAdapters.detectHarness(neutralEnv(dshHome)), 'generic',
    '~/.dsh/profiles alone must resolve generic');

  const dshExplicit = homeWith('sdw-00133-dsh-explicit-', 'profiles');
  const dshExplicitEnv = { ...neutralEnv(homeWith('sdw-00133-dsh-explicit-home-')), DSH_HOME: dshExplicit };
  assert.equal(harnessAdapters.detectHarness(dshExplicitEnv), 'generic',
    '$DSH_HOME/profiles alone must resolve generic');

  const museHome = homeWith('sdw-00133-muse-home-', path.join('.config', 'muse'));
  assert.equal(harnessAdapters.detectHarness(neutralEnv(museHome)), 'generic',
    '~/.config/muse alone must resolve generic');

  const xdgConfig = homeWith('sdw-00133-xdg-config-', 'muse');
  const xdgEnv = { ...neutralEnv(homeWith('sdw-00133-xdg-home-')), XDG_CONFIG_HOME: xdgConfig };
  assert.equal(harnessAdapters.detectHarness(xdgEnv), 'generic',
    '$XDG_CONFIG_HOME/muse alone must resolve generic');
});
});

// Spec 00133: marker collisions resolve by the documented precedence order and
// diagnostics name every matching adapter and marker (AC3); an unmatched
// environment resolves to generic and diagnostics list the inspected markers
// (AC4).
//
// Diagnostics contract asserted here, read from the same registry that drives
// detection:
//   diagnoseHarness(env, options) -> {
//     adapter: <canonical id>,                           // winner, 'generic' when none
//     matches: [{ adapter, markers: [<marker>, ...] }],  // every matching adapter, precedence order
//     inspectedMarkers: [<marker>, ...]                  // every marker detection inspected
//   }
const PRECEDENCE_00133 = [
  'antigravity',
  'dsh',
  'claude-code',
  'cursor-sdk',
  'cursor',
  'opencode',
  'muse'
];

// One representative env marker per adapter, keyed by canonical id.
const MARKER_00133 = {
  antigravity: { ANTIGRAVITY_APP: '1' },
  dsh: { DSH_USER_AGENT_SUFFIX: 'dsh-profile/headless' },
  'claude-code': { CLAUDE_CODE: '1' },
  'cursor-sdk': { CURSOR_SDK_TOKEN: 'sdk-token' },
  cursor: { CURSOR_PROJECT_DIR: '/project' },
  opencode: { OPENCODE_SESSION_ID: 'ses-1' },
  muse: { MUSE_SESSION_ID: 'muse-ses-1' }
};

function diagnoseWith(env) {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');
  assert.equal(typeof harnessAdapters.diagnoseHarness, 'function',
    'harness_adapters.cjs must expose diagnoseHarness(env, options) for detection diagnostics');
  return harnessAdapters.diagnoseHarness(env);
}

test('00448 consolidated sdw_harness_adapters group 8 (7 cases)', async (parent) => {
await parent.test('00133 AC3: every marker collision resolves by the documented precedence order', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');
  assert.equal(typeof harnessAdapters.detectHarness, 'function');

  const env = neutralEnv(isolatedHome('sdw-00133-precedence-home-'));

  // Total order, no ties: for every suffix of the documented precedence list,
  // the environment carrying exactly those markers resolves to the first one.
  for (let start = 0; start < PRECEDENCE_00133.length; start += 1) {
    const colliding = { ...env };
    for (const adapter of PRECEDENCE_00133.slice(start)) {
      Object.assign(colliding, MARKER_00133[adapter]);
    }
    const winner = PRECEDENCE_00133[start];
    const expectedOrder = PRECEDENCE_00133.slice(start);

    assert.equal(harnessAdapters.detectHarness(colliding), winner,
      `Markers of ${expectedOrder.join(', ')} must resolve to the documented winner "${winner}"`);

    const diagnostics = diagnoseWith(colliding);
    assert.equal(diagnostics.adapter, winner,
      `Diagnostics must report the documented winner "${winner}": ${JSON.stringify(diagnostics)}`);
    assert.deepEqual(diagnostics.matches.map((match) => match.adapter), expectedOrder,
      `Diagnostics must name every matching adapter in precedence order: ${JSON.stringify(diagnostics.matches)}`);
    assert.equal(diagnostics.matches[0].adapter, diagnostics.adapter,
      'The first reported match must be the resolved winner');
  }
});

await parent.test('00133 AC3: a collision names every matching adapter and marker, and the winner is exact', () => {
  const env = neutralEnv(isolatedHome('sdw-00133-collision-home-'));
  const colliding = { ...env };
  for (const adapter of PRECEDENCE_00133) Object.assign(colliding, MARKER_00133[adapter]);

  assert.equal(harnessAdapters.detectHarness(colliding), 'antigravity',
    'antigravity is most specific and must win the full collision');

  const diagnostics = diagnoseWith(colliding);
  assert.equal(diagnostics.adapter, 'antigravity',
    `Diagnostics must resolve the exact winner "antigravity": ${JSON.stringify(diagnostics)}`);
  assert.deepEqual(
    diagnostics.matches,
    PRECEDENCE_00133.map((adapter) => ({ adapter, markers: [Object.keys(MARKER_00133[adapter])[0]] })),
    `Diagnostics must name every matching adapter and its marker: ${JSON.stringify(diagnostics.matches)}`);

  // Diagnostics are a rendering of the same facts: every matching adapter and
  // marker must be named in the serialized output.
  const serialized = JSON.stringify(diagnostics);
  for (const adapter of PRECEDENCE_00133) {
    assert.ok(serialized.includes(adapter), `Diagnostics must name matching adapter "${adapter}": ${serialized}`);
    assert.ok(serialized.includes(Object.keys(MARKER_00133[adapter])[0]),
      `Diagnostics must name the marker of "${adapter}": ${serialized}`);
  }
});

await parent.test('00133 AC3: the deliberate cursor-over-opencode change resolves to cursor and names both matches', () => {
  const env = {
    ...neutralEnv(isolatedHome('sdw-00133-cursor-collision-home-')),
    CURSOR_PROJECT_DIR: '/project',
    OPENCODE_API_KEY: 'ambient-key'
  };

  assert.equal(harnessAdapters.detectHarness(env), 'cursor',
    'A Cursor session exporting OPENCODE_API_KEY must resolve to cursor, not opencode');

  const diagnostics = diagnoseWith(env);
  assert.equal(diagnostics.adapter, 'cursor', `Diagnostics must report "cursor": ${JSON.stringify(diagnostics)}`);
  assert.deepEqual(diagnostics.matches, [
    { adapter: 'cursor', markers: ['CURSOR_PROJECT_DIR'] },
    { adapter: 'opencode', markers: ['OPENCODE_API_KEY'] }
  ], `Diagnostics must name both colliding adapters and markers: ${JSON.stringify(diagnostics.matches)}`);
});

await parent.test('00133 AC3: CURSOR_SDK_* is never counted as a cursor marker during a collision', () => {
  const env = {
    ...neutralEnv(isolatedHome('sdw-00133-cursor-sdk-collision-home-')),
    CURSOR_SDK_TOKEN: 'sdk-token',
    GROK_SESSION: 'grok-session'
  };

  assert.equal(harnessAdapters.detectHarness(env), 'cursor-sdk',
    'cursor-sdk is more specific than cursor and must win the collision');

  const diagnostics = diagnoseWith(env);
  assert.equal(diagnostics.adapter, 'cursor-sdk', `Diagnostics must report "cursor-sdk": ${JSON.stringify(diagnostics)}`);
  assert.deepEqual(diagnostics.matches, [
    { adapter: 'cursor-sdk', markers: ['CURSOR_SDK_TOKEN'] },
    { adapter: 'cursor', markers: ['GROK_SESSION'] }
  ], `CURSOR_SDK_* must be attributed only to cursor-sdk: ${JSON.stringify(diagnostics.matches)}`);
});

await parent.test('00133 AC3: sdw-run auto dispatch (consumer) resolves a collision by the documented winner', () => {
  const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
  assert.equal(typeof sdwRun.dispatchNextTask, 'function');

  const ws = setupWorkspace({ harness: { adapter: 'auto' } });
  const state = {
    runId: 'run-00133-collision',
    specSlug: 'test-spec',
    specPath: path.join(ws.tmpDir, '.sdw', 'specs', '00001-test.md'),
    steps: { 4: { status: 'pending', tasks: {} } }
  };
  const dagPlan = {
    tasks: [{
      id: 'task-1-impl',
      role: 'implementation',
      title: 'Test Implementation Task',
      coveredAcs: ['AC3'],
      dependencies: []
    }]
  };

  const result = sdwRun.dispatchNextTask({
    targetRoot: ws.tmpDir,
    state,
    dagPlan,
    specAcs: [{ id: 'AC3', text: 'Collision resolves by documented precedence' }],
    specSlug: 'test-spec',
    specPath: state.specPath,
    options: {
      env: {
        ...neutralEnv(isolatedHome('sdw-00133-dispatch-home-')),
        CURSOR_PROJECT_DIR: '/project',
        OPENCODE_API_KEY: 'ambient-key'
      }
    }
  });

  assert.ok(result.ok, 'Dispatch must succeed');
  assert.equal(result.envelope.harness.harness, 'cursor',
    'sdw-run auto dispatch must route a Cursor/OpenCode collision to cursor');
});

await parent.test('00133 AC4: an unmatched environment resolves to the exact generic fallback and lists the inspected markers', () => {
  const env = neutralEnv(isolatedHome('sdw-00133-unmatched-home-'));

  assert.equal(harnessAdapters.detectHarness(env), 'generic',
    'An environment with no adapter marker must resolve to generic');

  const diagnostics = diagnoseWith(env);
  assert.equal(diagnostics.adapter, 'generic',
    `Diagnostics must report the exact "generic" fallback: ${JSON.stringify(diagnostics)}`);
  assert.deepEqual(diagnostics.matches, [],
    `No adapter may be reported as matching: ${JSON.stringify(diagnostics.matches)}`);

  assert.ok(Array.isArray(diagnostics.inspectedMarkers),
    `Diagnostics must list the inspected markers: ${JSON.stringify(diagnostics)}`);
  assert.ok(diagnostics.inspectedMarkers.length >= PRECEDENCE_00133.length,
    `Diagnostics must inspect at least one marker per specific adapter: ${JSON.stringify(diagnostics.inspectedMarkers)}`);

  const inspected = diagnostics.inspectedMarkers.join(' ').toLowerCase();
  const familyTokens = {
    antigravity: /antigravity|agy/,
    dsh: /dsh/,
    'claude-code': /claude/,
    'cursor-sdk': /cursor_sdk/,
    cursor: /cursor/,
    opencode: /opencode/,
    muse: /muse/
  };
  for (const adapter of PRECEDENCE_00133) {
    assert.match(inspected, familyTokens[adapter],
      `Inspected markers must cover adapter "${adapter}": ${JSON.stringify(diagnostics.inspectedMarkers)}`);
  }
});

await parent.test('00133 AC4: a near-miss marker stays generic and diagnostics still list the inspected markers', () => {
  const env = {
    ...neutralEnv(isolatedHome('sdw-00133-near-miss-home-')),
    DSH_USER_AGENT_SUFFIX: 'other-profile/headless',
    SOME_OTHER_VAR: 'value'
  };

  assert.equal(harnessAdapters.detectHarness(env), 'generic',
    'A DSH_USER_AGENT_SUFFIX without the dsh-profile/ prefix must resolve to generic');

  const diagnostics = diagnoseWith(env);
  assert.equal(diagnostics.adapter, 'generic',
    `Diagnostics must report the exact "generic" fallback: ${JSON.stringify(diagnostics)}`);
  assert.deepEqual(diagnostics.matches, [],
    `A near-miss marker must not be reported as a match: ${JSON.stringify(diagnostics.matches)}`);
  assert.match(diagnostics.inspectedMarkers.join(' ').toLowerCase(), /dsh/,
    `Diagnostics must list the inspected dsh marker: ${JSON.stringify(diagnostics.inspectedMarkers)}`);
});
});

// Spec 00133 AC5: harness diagnostics requested for a task context must name
// the resolved adapter, the matched marker (or none), and the emitted dispatch
// command. diagnoseHarness(env, options) extends the AC3/AC4 shape:
//   options.taskContext -> the task context the dispatch command is emitted for
//   marker              -> the winner's first matched marker, or null (generic)
//   dispatch            -> the dispatch envelope formatDispatch emits for that
//                          adapter and task context: `command` in cli mode,
//                          `instruction` in instruction mode
const TASK_CONTEXT_00133 = {
  taskId: 'task-5-impl',
  title: 'Sentinel dispatch task',
  role: 'implementation',
  promptFile: '.sdw/state/00133-run/task-5-impl.prompt.md'
};

function diagnoseForTask(env, taskContext = TASK_CONTEXT_00133) {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');
  assert.equal(typeof harnessAdapters.diagnoseHarness, 'function',
    'harness_adapters.cjs must expose diagnoseHarness(env, options) for harness diagnostics');
  return harnessAdapters.diagnoseHarness(env, { taskContext });
}

function emittedDispatchText(envelope) {
  return envelope.command || envelope.instruction;
}

test('00448 consolidated sdw_harness_adapters group 7 (3 cases)', async (parent) => {
await parent.test('00133 AC5: antigravity diagnostics name the adapter, the matched marker, and the exact emitted command', () => {
  const env = {
    ...neutralEnv(isolatedHome('sdw-00133-ac5-antigravity-home-')),
    ANTIGRAVITY_APP: '1'
  };

  const diagnostics = diagnoseForTask(env);
  assert.equal(diagnostics.adapter, 'antigravity',
    `Diagnostics must name the resolved adapter: ${JSON.stringify(diagnostics)}`);
  assert.equal(diagnostics.marker, 'ANTIGRAVITY_APP',
    `Diagnostics must name the matched marker: ${JSON.stringify(diagnostics)}`);
  assert.ok(diagnostics.dispatch && typeof diagnostics.dispatch === 'object',
    `Diagnostics must name the emitted dispatch command: ${JSON.stringify(diagnostics)}`);
  assert.equal(diagnostics.dispatch.harness, 'antigravity',
    'The emitted dispatch must target the resolved adapter');
  assert.equal(diagnostics.dispatch.mode, 'cli', 'antigravity dispatches through its CLI emitter');
  assert.equal(
    diagnostics.dispatch.command,
    'agy -p "Read .sdw/state/00133-run/task-5-impl.prompt.md and execute it exactly as written, then report back per its report contract." --disable-slash-commands --mode accept-edits --effort low',
    `Diagnostics must name the exact command emitted for the task context: ${JSON.stringify(diagnostics.dispatch)}`);
});

await parent.test('00133 AC5: generic diagnostics report no matched marker (null) and still name the emitted dispatch', () => {
  const env = neutralEnv(isolatedHome('sdw-00133-ac5-generic-home-'));

  const diagnostics = diagnoseForTask(env);
  assert.equal(diagnostics.adapter, 'generic',
    `Diagnostics must name the exact generic fallback: ${JSON.stringify(diagnostics)}`);
  assert.equal(diagnostics.marker, null,
    `An unmatched environment must report no matched marker as null: ${JSON.stringify(diagnostics)}`);
  assert.ok(diagnostics.dispatch && typeof diagnostics.dispatch === 'object',
    `Diagnostics must still name the emitted dispatch command: ${JSON.stringify(diagnostics)}`);
  assert.equal(diagnostics.dispatch.harness, 'generic',
    'The emitted dispatch must target the resolved generic fallback');
  assert.equal(diagnostics.dispatch.mode, 'instruction', 'generic dispatches in instruction mode');
  assert.equal(
    diagnostics.dispatch.instruction,
    'Read .sdw/state/00133-run/task-5-impl.prompt.md and execute it exactly as written, then report back per its report contract.',
    `Diagnostics must name the exact instruction emitted for the task context: ${JSON.stringify(diagnostics.dispatch)}`);
});

await parent.test('00133 AC5: every adapter names its resolved id, matched marker, and the dispatch the emitter emits for the task context', () => {
  for (const adapter of PRECEDENCE_00133) {
    const marker = Object.keys(MARKER_00133[adapter])[0];
    const env = {
      ...neutralEnv(isolatedHome(`sdw-00133-ac5-${adapter}-home-`)),
      ...MARKER_00133[adapter]
    };

    const diagnostics = diagnoseForTask(env);
    assert.equal(diagnostics.adapter, adapter,
      `Diagnostics must name the resolved adapter "${adapter}": ${JSON.stringify(diagnostics)}`);
    assert.equal(diagnostics.marker, marker,
      `Diagnostics must name the matched marker "${marker}" for ${adapter}: ${JSON.stringify(diagnostics)}`);
    assert.equal(diagnostics.marker, diagnostics.matches[0].markers[0],
      'The reported marker must be the winner\'s first matched marker');

    const emitted = harnessAdapters.formatDispatch(adapter, TASK_CONTEXT_00133, { env });
    assert.deepEqual(diagnostics.dispatch, emitted,
      `Diagnostics must report the dispatch envelope emitted for ${adapter}: ${JSON.stringify(diagnostics.dispatch)}`);
    assert.ok(emittedDispatchText(diagnostics.dispatch).includes(TASK_CONTEXT_00133.promptFile),
      `The emitted dispatch must be built from the task context prompt file: ${JSON.stringify(diagnostics.dispatch)}`);

    const serialized = JSON.stringify(diagnostics);
    assert.ok(serialized.includes(marker),
      `The serialized diagnostics must name the matched marker "${marker}": ${serialized}`);
  }
});
});

// Spec 00133 AC6: one registry drives VALID_ADAPTERS and the harness.adapter
// config schema enum (embedded DEFAULT_SCHEMA plus both config.schema.json
// copies), so no adapter id or alias can exist in one place but not another.
const REPO_ROOT_00133 = path.join(__dirname, '..');
const PACKAGE_JSON_00133 = path.join(REPO_ROOT_00133, 'package.json');

function registryAdapterList() {
  assert.ok(Array.isArray(harnessAdapters.ADAPTER_REGISTRY),
    'harness_adapters.cjs must expose the ADAPTER_REGISTRY that drives detection');
  return harnessAdapters.ADAPTER_REGISTRY.flatMap((entry) => [entry.id, ...entry.aliases]);
}

function adapterEnumOf(schema, label) {
  const enumValues = schema
    && schema.properties && schema.properties.harness
    && schema.properties.harness.properties && schema.properties.harness.properties.adapter
    && schema.properties.harness.properties.adapter.enum;
  assert.ok(Array.isArray(enumValues), `${label} must declare a harness.adapter enum: ${JSON.stringify(enumValues)}`);
  return enumValues;
}

function readSchemaCopy(relativePath) {
  const schemaPath = path.join(REPO_ROOT_00133, relativePath);
  assert.ok(fs.existsSync(schemaPath), `${relativePath} must exist`);
  return JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
}

test('00448 consolidated sdw_harness_adapters group 6 (4 cases)', async (parent) => {
await parent.test('00133 AC6: VALID_ADAPTERS is exactly auto plus every registry id and alias, with no duplicate', () => {
  const registered = registryAdapterList();
  assert.equal(harnessAdapters.VALID_ADAPTERS[0], 'auto', 'VALID_ADAPTERS must start with the "auto" sentinel');
  assert.deepEqual([...harnessAdapters.VALID_ADAPTERS].sort(), ['auto', ...registered].sort(),
    `VALID_ADAPTERS must be driven by the registry, with no missing or extra id/alias: ${JSON.stringify(harnessAdapters.VALID_ADAPTERS)}`);
  assert.equal(new Set(harnessAdapters.VALID_ADAPTERS).size, harnessAdapters.VALID_ADAPTERS.length,
    `VALID_ADAPTERS must not repeat an adapter id or alias: ${JSON.stringify(harnessAdapters.VALID_ADAPTERS)}`);

  // No canonical id may be re-registered as an alias of another adapter.
  for (const canonical of harnessAdapters.CANONICAL_ADAPTERS) {
    assert.equal(harnessAdapters.resolveCanonicalAdapter(canonical), canonical,
      `Canonical id "${canonical}" must resolve to itself`);
  }
  for (const entry of harnessAdapters.ADAPTER_REGISTRY) {
    for (const alias of entry.aliases) {
      assert.ok(!harnessAdapters.CANONICAL_ADAPTERS.includes(alias),
        `Alias "${alias}" of "${entry.id}" must not shadow a canonical adapter id`);
      assert.equal(harnessAdapters.resolveCanonicalAdapter(alias), entry.id,
        `Alias "${alias}" must resolve to "${entry.id}"`);
    }
  }
});

await parent.test('00133 AC6: the config schema enum is the registry-derived VALID_ADAPTERS, not a second hand-kept list', () => {
  const expected = [...harnessAdapters.VALID_ADAPTERS].sort();
  const defaultEnum = adapterEnumOf(sdwConfig.DEFAULT_SCHEMA, 'DEFAULT_SCHEMA');

  assert.deepEqual([...defaultEnum].sort(), expected,
    `DEFAULT_SCHEMA harness.adapter enum must be exactly VALID_ADAPTERS: ${JSON.stringify(defaultEnum)}`);

  for (const relativePath of ['.sdw/config.schema.json', 'skills/sdw-config/references/config.schema.json']) {
    const enumValues = adapterEnumOf(readSchemaCopy(relativePath), relativePath);
    assert.deepEqual([...enumValues].sort(), expected,
      `${relativePath} harness.adapter enum must be exactly VALID_ADAPTERS: ${JSON.stringify(enumValues)}`);
    assert.deepEqual(enumValues, defaultEnum,
      `${relativePath} harness.adapter enum must match DEFAULT_SCHEMA order: ${JSON.stringify(enumValues)}`);
  }
});

await parent.test('00133 AC6: every registry adapter is accepted by the config validator', () => {
  assert.ok(sdwConfig, 'sdw_config module must be available');
  const baseConfig = {
    specsDir: '{projectRoot}/.sdw/specs',
    stateDir: '{projectRoot}/.sdw/state'
  };

  for (const adapter of harnessAdapters.VALID_ADAPTERS) {
    const result = sdwConfig.validateConfigSchema({ ...baseConfig, harness: { adapter } }, REPO_ROOT_00133);
    assert.deepEqual(result.errors, [],
      `The config validator must accept registry adapter "${adapter}": ${JSON.stringify(result.errors)}`);
  }
});

await parent.test('00133 AC6: an unregistered adapter is rejected with a descriptive error, not accepted', () => {
  const result = sdwConfig.validateConfigSchema({
    specsDir: '{projectRoot}/.sdw/specs',
    stateDir: '{projectRoot}/.sdw/state',
    harness: { adapter: 'not-an-adapter' }
  }, REPO_ROOT_00133);

  assert.equal(result.valid, false, 'An unregistered adapter must be rejected');
  const adapterErrors = result.errors.filter((message) => message.includes('harness.adapter'));
  assert.equal(adapterErrors.length, 1,
    `Exactly one harness.adapter error must be reported: ${JSON.stringify(result.errors)}`);
  assert.match(adapterErrors[0], /must be one of/,
    `The rejection must be descriptive: ${adapterErrors[0]}`);
  assert.ok(adapterErrors[0].includes('muse') && adapterErrors[0].includes('cursor-sdk'),
    `The rejection must name the registry-driven values: ${adapterErrors[0]}`);
});
});

// Spec 00133 AC7: the delivery gate itself must pass — `sdw-rules doctor` and
// `npm test`. The npm test half cannot be asserted from inside the suite it
// runs (that would recurse), so this file pins the gate wiring and the absence
// of skip/only escapes that would let the suite pass vacuously; the real full
// suite execution is recorded in the task evidence.
function runDoctorGate00133() {
  const scriptPath = path.join(REPO_ROOT_00133, 'skills', 'sdw-rules', 'scripts', 'sdw_rules.cjs');
  assert.ok(fs.existsSync(scriptPath), 'skills/sdw-rules/scripts/sdw_rules.cjs must exist');

  // Tier 1 isolation (00406): strip the outer test-runner marker and host
  // harness markers so the child cannot inherit a nested `node --test`
  // context or host detection; doctor is a plain CLI process.
  const env = cleanHarnessEnv(process.env, { home: REPO_ROOT_00133 });

  try {
    const stdout = execFileSync(process.execPath, [scriptPath, 'doctor', '--json'], {
      cwd: REPO_ROOT_00133,
      encoding: 'utf8',
      env
    });
    return { status: 0, output: stdout };
  } catch (error) {
    const status = typeof error.status === 'number' ? error.status : -1;
    return { status, output: `${error.stdout || ''}${error.stderr || ''}` };
  }
}

test('00448 consolidated sdw_harness_adapters group 5 (2 cases)', async (parent) => {
await parent.test('00133 AC7: the sdw-rules doctor gate exits 0 and reports zero violations', () => {
  const doctor = runDoctorGate00133();

  assert.equal(doctor.status, 0,
    `sdw-rules doctor must exit 0: ${doctor.output}`);
  const report = JSON.parse(doctor.output);
  assert.equal(report.passed, true,
    `sdw-rules doctor must report passed: ${doctor.output}`);
  assert.equal(report.violationsCount, 0,
    `sdw-rules doctor must report zero violations: ${doctor.output}`);
  assert.deepEqual(report.violations, [],
    `sdw-rules doctor must report no violations: ${JSON.stringify(report.violations)}`);
  assert.ok(report.checkedSkillsCount >= 15,
    `sdw-rules doctor must verify the installed skill set: ${report.checkedSkillsCount}`);
});

await parent.test('00133 AC7: npm test runs every tests/*.test.cjs file, including this adapter suite, with no skip or only escape', () => {
  const pkg = JSON.parse(fs.readFileSync(PACKAGE_JSON_00133, 'utf8'));
  assert.equal(pkg.scripts && pkg.scripts.test, 'node --test tests/*.test.cjs',
    `The npm test gate must run every tests/*.test.cjs suite: ${JSON.stringify(pkg.scripts)}`);

  // This suite must be collected by that glob, not orphaned outside it.
  const relativeTestFile = path.relative(REPO_ROOT_00133, __filename).split(path.sep).join('/');
  assert.match(relativeTestFile, /^tests\/[^/]+\.test\.cjs$/,
    `The adapter suite must match the npm test glob: ${relativeTestFile}`);

  // No skip/only marker may silently drop the AC assertions from the gate.
  const source = fs.readFileSync(__filename, 'utf8');
  assert.doesNotMatch(source, /\btest\.only\s*\(/, 'The adapter suite must not mark a test as only');
  assert.doesNotMatch(source, /\btest\.skip\s*\(/, 'The adapter suite must not skip a test');
  assert.doesNotMatch(source, /\bskip\s*:\s*true\b/, 'The adapter suite must not skip a test via options');
});
});

// Spec 00187: the harness actually running the session must outrank a
// persistent install marker, and every subagent dispatch must inherit it.
// All fixtures below are injected env/homedir objects. No host marker
// (~/.dsh/profiles, ~/.config/muse, OPENCODE_SESSION_ID from the real shell)
// is ever read, so detection stays a pure function of the fixture.
const PROMPT_FILE_00187 = '.sdw/state/00187/task-task-1-test.prompt.md';

function taskContext00187(overrides = {}) {
  return {
    taskId: 'task-1-test',
    title: 'Harness detection test task',
    role: 'test_author',
    promptFile: PROMPT_FILE_00187,
    ...overrides
  };
}

// A homedir carrying only the persistent dsh install marker ~/.dsh/profiles.
function homeWithDshMarker(prefix) {
  const home = isolatedHome(prefix);
  fs.mkdirSync(path.join(home, '.dsh', 'profiles'), { recursive: true });
  return home;
}

// OPENCODE_SESSION_ID is the session-scoped marker named by spec 00187.
// neutralEnv points HOME/XDG_CONFIG_HOME at the injected fixture so no host
// filesystem marker can leak into the case.
function opencodeSessionEnv(home) {
  return { ...neutralEnv(home), OPENCODE_SESSION_ID: 'session-00187' };
}

function dispatch00187(adapterName, env, taskContext = taskContext00187()) {
  const warnings = [];
  const originalWarn = console.warn;
  console.warn = (...args) => warnings.push(args.join(' '));
  try {
    const envelope = harnessAdapters.formatDispatch(adapterName, taskContext, { env });
    return { envelope, warnings };
  } finally {
    console.warn = originalWarn;
  }
}

test('00448 consolidated sdw_harness_adapters group 4 (8 cases)', async (parent) => {
await parent.test('00187 AC1: an OpenCode session marker outranks a dsh install marker in the homedir', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');
  const home = homeWithDshMarker('sdw-00187-ac1-dsh-home-');
  const env = opencodeSessionEnv(home);

  assert.equal(harnessAdapters.detectHarness(env), 'opencode',
    'OPENCODE_SESSION_ID session evidence must beat the ~/.dsh/profiles install marker');

  const diagnostics = harnessAdapters.diagnoseHarness(env);
  assert.equal(diagnostics.adapter, 'opencode',
    `Diagnostics must resolve the session harness: ${JSON.stringify(diagnostics)}`);
  assert.ok(/OPENCODE/.test(diagnostics.marker),
    `The winning marker must come from OpenCode session evidence, not an install marker: ${JSON.stringify(diagnostics)}`);
});

await parent.test('00187 AC1: an OpenCode session marker outranks both dsh and stale muse install markers', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');
  const home = homeWithDshMarker('sdw-00187-ac1-multi-home-');
  fs.mkdirSync(path.join(home, '.config', 'muse'), { recursive: true });
  const env = opencodeSessionEnv(home);

  assert.equal(harnessAdapters.detectHarness(env), 'opencode',
    'Session evidence must beat every filesystem install marker, including a stale ~/.config/muse');
});

await parent.test('00187 AC1 (updated for 00515 AC3): a lone dsh install marker with no session evidence resolves generic', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');
  const home = homeWithDshMarker('sdw-00187-ac1-dsh-only-home-');

  assert.equal(harnessAdapters.detectHarness(neutralEnv(home)), 'generic',
    'With no session marker present, ~/.dsh/profiles alone must resolve generic');
});

await parent.test('00187 AC1 (updated for 00515 AC3): OpenCode API key alone without session evidence resolves generic', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');
  const bareHome = isolatedHome('sdw-00187-ac1-apikey-home-');
  const env = { ...neutralEnv(bareHome), OPENCODE_API_KEY: 'key-only' };

  assert.equal(harnessAdapters.detectHarness(env), 'generic',
    'OPENCODE_API_KEY alone without session evidence must resolve generic');
});

await parent.test('00187 AC2: auto dispatch in an OpenCode session emits opencode identity and opencode run command', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');
  const home = homeWithDshMarker('sdw-00187-ac2-home-');
  const env = opencodeSessionEnv(home);

  const { envelope } = dispatch00187('auto', env);
  assert.equal(envelope.harness, 'opencode',
    `The dispatch identity must name the running harness: ${JSON.stringify(envelope)}`);
  assert.equal(envelope.mode, 'cli', 'opencode dispatches through its CLI emitter');
  assert.ok(envelope.command.startsWith('opencode run'),
    `Auto dispatch must emit an opencode run command: ${envelope.command}`);
  assert.ok(!envelope.command.startsWith('dsh headless'),
    `Auto dispatch must not launch the installed-but-not-running dsh CLI: ${envelope.command}`);
});

await parent.test('00187 AC2: sdw-run auto dispatch (consumer) inherits the OpenCode session harness', () => {
  const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
  assert.equal(typeof sdwRun.dispatchNextTask, 'function');

  const ws = setupWorkspace({ harness: { adapter: 'auto' } });
  const state = {
    runId: 'run-00187-inherit',
    specSlug: 'test-spec',
    specPath: path.join(ws.tmpDir, '.sdw', 'specs', '00001-test.md'),
    steps: { 4: { status: 'pending', tasks: {} } }
  };
  const dagPlan = {
    tasks: [{
      id: 'task-1-test',
      role: 'test_author',
      title: 'Inherit harness test',
      coveredAcs: ['AC2'],
      dependencies: []
    }]
  };
  const home = homeWithDshMarker('sdw-00187-ac2-dispatch-home-');

  const result = sdwRun.dispatchNextTask({
    targetRoot: ws.tmpDir,
    state,
    dagPlan,
    specAcs: [{ id: 'AC2', text: 'Subagents inherit the session harness' }],
    specSlug: 'test-spec',
    specPath: state.specPath,
    options: { env: opencodeSessionEnv(home) }
  });

  assert.ok(result.ok, 'Dispatch must succeed');
  assert.equal(result.envelope.harness.harness, 'opencode',
    `sdw-run auto dispatch must inherit the OpenCode session harness: ${JSON.stringify(result.envelope.harness)}`);
});

await parent.test('00187 AC1/AC2: a re-dispatch after abandonment inherits the same detected harness', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');
  const home = homeWithDshMarker('sdw-00187-seq-home-');
  const env = opencodeSessionEnv(home);
  const envSnapshot = { ...env };

  const first = dispatch00187('auto', env, taskContext00187({ taskId: 'task-1-impl' })).envelope;
  // Abandonment: a fresh dispatch runs later in the same session environment.
  const second = dispatch00187('auto', env, taskContext00187({ taskId: 'task-1-impl-retry' })).envelope;

  assert.equal(first.harness, 'opencode', 'The original dispatch must inherit the session harness');
  assert.equal(second.harness, 'opencode', 'The re-dispatch must inherit the same session harness');
  assert.equal(first.harness, second.harness, 'A re-dispatch must not change the detected harness');
  assert.equal(harnessAdapters.detectHarness(env), 'opencode',
    'Repeated detection in one session environment must stay stable');
  assert.deepEqual(env, envSnapshot, 'Detection and dispatch must not mutate the injected env');
});

await parent.test('00187 AC3: no session or install markers keeps the exact generic fallback', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');
  const home = isolatedHome('sdw-00187-ac3-home-');
  const env = neutralEnv(home);

  assert.equal(harnessAdapters.detectHarness(env), 'generic',
    'An environment with no session or install marker must resolve to generic');

  const diagnostics = harnessAdapters.diagnoseHarness(env);
  assert.equal(diagnostics.adapter, 'generic',
    `Diagnostics must report the exact generic fallback: ${JSON.stringify(diagnostics)}`);
  assert.equal(diagnostics.marker, null,
    'An unmatched environment must report no winning marker');
  assert.deepEqual(diagnostics.matches, [],
    'No adapter may be reported as matching');

  const { envelope } = dispatch00187('auto', env);
  assert.equal(envelope.harness, 'generic', 'Auto dispatch with no marker must stay generic');
  assert.equal(envelope.mode, 'instruction', 'The generic fallback is instruction-mode');
  assert.equal(envelope.instruction,
    `Read ${PROMPT_FILE_00187} and execute it exactly as written, then report back per its report contract.`,
    `The generic fallback must carry the exact prompt instruction: ${JSON.stringify(envelope)}`);
});
});

test('00448 consolidated sdw_harness_adapters group 3 (8 cases)', async (parent) => {
await parent.test('00187 AC4: an explicit configured adapter overrides session-based detection', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');
  const home = homeWithDshMarker('sdw-00187-ac4-home-');
  const env = opencodeSessionEnv(home);

  const explicitDsh = dispatch00187('dsh', env).envelope;
  assert.equal(explicitDsh.harness, 'dsh',
    'An explicit dsh adapter must win even in an OpenCode session');
  assert.ok(explicitDsh.command.startsWith('dsh headless'),
    `Explicit dsh must keep its CLI command: ${explicitDsh.command}`);

  const explicitOpencode = dispatch00187('opencode', env).envelope;
  assert.equal(explicitOpencode.harness, 'opencode',
    'An explicit opencode adapter must keep resolving to opencode');
  assert.ok(explicitOpencode.command.startsWith('opencode run'),
    `Explicit opencode must keep its CLI command: ${explicitOpencode.command}`);
});

// --- Spec 00199: Evaluate Gemini Helium and Hydrogen models on Antigravity ---

await parent.test('00199 AC1: isSessionEvidence classifies Antigravity session env vars as session evidence', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');
  assert.equal(typeof harnessAdapters.isSessionEvidence, 'function',
    'harness_adapters must export isSessionEvidence');

  const agySessionVars = [
    'ANTIGRAVITY_CONVERSATION_ID',
    'ANTIGRAVITY_ROOT_CONVERSATION_ID',
    'ANTIGRAVITY_TRAJECTORY_ID',
    'ANTIGRAVITY_AGENT'
  ];
  for (const key of agySessionVars) {
    assert.equal(harnessAdapters.isSessionEvidence(key), true,
      `Expected ${key} to be classified as session evidence`);
  }

  // Negative check: filesystem marker is not session evidence
  assert.equal(harnessAdapters.isSessionEvidence('~/.gemini/antigravity'), false,
    'Filesystem marker ~/.gemini/antigravity must not be classified as session evidence');
});

await parent.test('00199 AC2: detectHarness prefers antigravity over opencode when ANTIGRAVITY_CONVERSATION_ID and OPENCODE_SESSION_ID are both set', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');
  const home = isolatedHome('sdw-00199-ac2-home-');
  const env = {
    HOME: home,
    ANTIGRAVITY_CONVERSATION_ID: 'conv-123',
    OPENCODE_SESSION_ID: 'oc-456'
  };
  assert.equal(harnessAdapters.detectHarness(env), 'antigravity',
    'ANTIGRAVITY_CONVERSATION_ID must beat OPENCODE_SESSION_ID in registry precedence order');
});

await parent.test('00199 AC3: detectHarness prefers opencode over ~/.gemini/antigravity install marker when OPENCODE_SESSION_ID is set', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');
  const home = isolatedHome('sdw-00199-ac3-home-');
  fs.mkdirSync(path.join(home, '.gemini', 'antigravity'), { recursive: true });
  const env = {
    HOME: home,
    OPENCODE_SESSION_ID: 'oc-789'
  };
  assert.equal(harnessAdapters.detectHarness(env), 'opencode',
    'Install marker ~/.gemini/antigravity must never beat foreign OPENCODE_SESSION_ID');
});

await parent.test('00199 AC4: formatDispatch for antigravity omits --effort when effort is default or invalid', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');
  const invalidEfforts = ['default', 'turbo', 'ultra'];
  for (const effort of invalidEfforts) {
    const dispatch = harnessAdapters.formatDispatch('antigravity', {
      taskId: 'task-1',
      promptFile: '.sdw/state/00199/task.prompt.md',
      model: 'gemini-helium',
      effort
    }, {});
    assert.equal(dispatch.harness, 'antigravity');
    assert.ok(!dispatch.command.includes('--effort'),
      `Command must omit --effort for effort=${JSON.stringify(effort)}: ${dispatch.command}`);
  }
});

await parent.test('00199 AC5: formatDispatch for antigravity emits --effort for valid efforts with unsuffixed or omitted model', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');
  const validEfforts = ['none', 'low', 'medium', 'high', 'xhigh', 'max'];
  for (const effort of validEfforts) {
    const withModel = harnessAdapters.formatDispatch('antigravity', {
      taskId: 'task-1',
      promptFile: '.sdw/state/00199/task.prompt.md',
      model: 'gemini-helium',
      effort
    }, {});
    assert.ok(withModel.command.includes(`--effort ${effort}`),
      `Expected --effort ${effort} with unsuffixed model: ${withModel.command}`);

    const withoutModel = harnessAdapters.formatDispatch('antigravity', {
      taskId: 'task-1',
      promptFile: '.sdw/state/00199/task.prompt.md',
      effort
    }, {});
    assert.ok(withoutModel.command.includes(`--effort ${effort}`),
      `Expected --effort ${effort} with omitted model: ${withoutModel.command}`);
  }
});

await parent.test('00199 AC6: formatDispatch for antigravity omits --effort when model ID ends in effort suffix', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');
  const suffixes = ['none', 'low', 'medium', 'high', 'xhigh', 'max'];
  for (const suffix of suffixes) {
    const model = `gemini-helium-${suffix}`;
    const dispatch = harnessAdapters.formatDispatch('antigravity', {
      taskId: 'task-2',
      promptFile: '.sdw/state/00199/task.prompt.md',
      model,
      effort: 'high'
    }, {});
    assert.equal(dispatch.harness, 'antigravity');
    assert.ok(dispatch.command.includes(`--model ${model}`),
      `Command must keep --model ${model}: ${dispatch.command}`);
    assert.ok(!dispatch.command.includes('--effort'),
      `Command must omit --effort for suffixed model ${model}: ${dispatch.command}`);
  }
});

await parent.test('00199 AC7: formatDispatch for antigravity includes --disable-slash-commands', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');
  const dispatch = harnessAdapters.formatDispatch('antigravity', {
    taskId: 'task-2',
    promptFile: '.sdw/state/00199/task.prompt.md',
    model: 'gemini-helium',
    effort: 'low'
  }, {});
  assert.equal(dispatch.harness, 'antigravity');
  assert.ok(dispatch.command.includes('--disable-slash-commands'),
    `Command must include --disable-slash-commands: ${dispatch.command}`);
});
});

test('00448 consolidated sdw_harness_adapters group 2 (8 cases)', async (parent) => {
await parent.test('00199 AC8: formatDispatch for antigravity maps read-only roles (judge, reviewer) to --mode plan', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');
  for (const role of ['judge', 'reviewer']) {
    const dispatch = harnessAdapters.formatDispatch('antigravity', {
      taskId: 'task-2',
      role,
      promptFile: '.sdw/state/00199/task.prompt.md',
      model: 'gemini-helium',
      effort: 'low'
    }, {});
    assert.equal(dispatch.harness, 'antigravity');
    assert.ok(dispatch.command.includes('--mode plan'),
      `Role ${role} must map to --mode plan: ${dispatch.command}`);
  }
});

await parent.test('00199 AC9: formatDispatch for antigravity maps writer roles (implement, test, fixer) to --mode accept-edits', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');
  for (const role of ['implement', 'test', 'fixer']) {
    const dispatch = harnessAdapters.formatDispatch('antigravity', {
      taskId: 'task-2',
      role,
      promptFile: '.sdw/state/00199/task.prompt.md',
      model: 'gemini-helium',
      effort: 'low'
    }, {});
    assert.equal(dispatch.harness, 'antigravity');
    assert.ok(dispatch.command.includes('--mode accept-edits'),
      `Role ${role} must map to --mode accept-edits: ${dispatch.command}`);
  }
});

await parent.test('00199 AC10: formatDispatch for antigravity emits --print-timeout ceil(timeoutMs/1000)s for positive timeoutMs', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');
  const d1 = harnessAdapters.formatDispatch('antigravity', {
    taskId: 'task-2',
    promptFile: '.sdw/state/00199/task.prompt.md',
    model: 'gemini-helium',
    effort: 'low'
  }, { timeoutMs: 120000 });
  assert.ok(d1.command.includes('--print-timeout 120s'),
    `Expected --print-timeout 120s: ${d1.command}`);

  const d2 = harnessAdapters.formatDispatch('antigravity', {
    taskId: 'task-2',
    promptFile: '.sdw/state/00199/task.prompt.md',
    model: 'gemini-helium',
    effort: 'low'
  }, { timeoutMs: 1501 });
  assert.ok(d2.command.includes('--print-timeout 2s'),
    `Expected --print-timeout 2s (ceil(1501/1000)): ${d2.command}`);

  for (const invalid of [0, -1000, undefined, null]) {
    const d = harnessAdapters.formatDispatch('antigravity', {
      taskId: 'task-2',
      promptFile: '.sdw/state/00199/task.prompt.md',
      model: 'gemini-helium',
      effort: 'low'
    }, { timeoutMs: invalid });
    assert.ok(!d.command.includes('--print-timeout'),
      `Expected no --print-timeout for timeoutMs=${invalid}: ${d.command}`);
  }
});

await parent.test('00199 AC13: non-Antigravity adapters preserve dispatch command shapes and confirmation modalities', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');
  const expected = {
    dsh: { mode: 'cli', prefix: 'dsh headless ', confirm: 'readline' },
    'claude-code': { mode: 'cli', prefix: 'claude -p ', confirm: 'readline' },
    'cursor-sdk': { mode: 'instruction', confirm: 'readline' },
    cursor: { mode: 'cli', prefix: 'agent -p ', confirm: 'readline' },
    opencode: { mode: 'cli', prefix: 'opencode run ', confirm: 'readline' },
    muse: { mode: 'cli', confirm: 'readline' },
    generic: { mode: 'instruction', confirm: 'readline' }
  };

  for (const [adapter, spec] of Object.entries(expected)) {
    const dispatch = harnessAdapters.formatDispatch(adapter, {
      taskId: 'task-13',
      role: 'implement',
      promptFile: '.sdw/state/00199/task.prompt.md',
      model: 'test-model',
      effort: 'low'
    }, { timeoutMs: 60000 });
    assert.equal(dispatch.harness, adapter, `Expected harness ${adapter}`);
    assert.equal(dispatch.mode, spec.mode, `Expected mode ${spec.mode} for ${adapter}`);
    const text = dispatch.command || dispatch.instruction || '';
    if (spec.prefix) {
      assert.ok(text.startsWith(spec.prefix), `Expected ${adapter} command to start with "${spec.prefix}": ${text}`);
    }
    assert.ok(!text.includes('--disable-slash-commands'), `${adapter} must not emit --disable-slash-commands: ${text}`);
    assert.ok(!text.includes('--mode accept-edits'), `${adapter} must not emit --mode accept-edits: ${text}`);
    assert.ok(!text.includes('--print-timeout'), `${adapter} must not emit --print-timeout: ${text}`);
    const confirm = harnessAdapters.formatConfirmation(adapter, { question: 'Proceed?' });
    assert.equal(confirm.modality, spec.confirm, `Expected confirmation modality ${spec.confirm} for ${adapter}`);
  }

  // dsh --patch overlay generation (AC2, AC3, NS4).
  assert.equal(typeof harnessAdapters.buildDshPatchYaml, 'function',
    'harness_adapters.cjs must export buildDshPatchYaml');
  assert.equal(typeof harnessAdapters.parseDshModelRef, 'function',
    'harness_adapters.cjs must export parseDshModelRef');
  const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const patchCases = [
    { model: 'opencode-go/deepseek-v4.1-flash', effort: 'high', provider: 'opencode-go', modelId: 'deepseek-v4.1-flash', reasoningEffort: 'high' },
    { model: 'opencode-go/deepseek-v4.1-flash#max', effort: 'low', provider: 'opencode-go', modelId: 'deepseek-v4.1-flash', reasoningEffort: 'low' },
    ...['low', 'medium', 'high', 'xhigh', 'max'].map((effort) => ({
      model: 'opencode-go/beam-contributor', effort, provider: 'opencode-go', modelId: 'beam-contributor', reasoningEffort: effort
    })),
    { model: 'opencode-go/beam-contributor', effort: 'default', provider: 'opencode-go', modelId: 'beam-contributor', reasoningEffort: null },
    { model: 'opencode-go/beam-contributor', effort: undefined, provider: 'opencode-go', modelId: 'beam-contributor', reasoningEffort: null }
  ];
  for (const tc of patchCases) {
    const yaml = harnessAdapters.buildDshPatchYaml({ model: tc.model, effort: tc.effort });
    assert.ok(yaml.includes('agent-default-model'),
      `AC2: patch must declare agent-default-model for ${tc.model}: ${yaml}`);
    assert.match(yaml, new RegExp(`provider:\\s*["']?${escapeRegExp(tc.provider)}["']?`),
      `AC2: patch provider must be ${tc.provider} for ${tc.model}: ${yaml}`);
    assert.match(yaml, new RegExp(`model:\\s*["']?${escapeRegExp(tc.modelId)}["']?`),
      `AC2: patch model must be ${tc.modelId} for ${tc.model}: ${yaml}`);
    if (tc.reasoningEffort) {
      assert.match(yaml, new RegExp(`reasoningEffort:\\s*["']?${tc.reasoningEffort}["']?`),
        `AC3: patch reasoningEffort must be ${tc.reasoningEffort} for ${tc.model}: ${yaml}`);
    } else {
      assert.ok(!/reasoningEffort:/.test(yaml),
        `AC3: patch must omit reasoningEffort when effort is absent or default (${tc.effort}): ${yaml}`);
    }
  }

  const hostileYaml = harnessAdapters.buildDshPatchYaml({
    model: 'opencode-go/evil\n  injected: !!js/function "process.exit(1)"',
    effort: 'high'
  });
  assert.ok(!/^\s*injected:/m.test(hostileYaml),
    'NS4: hostile model must not inject a YAML key into the patch');
  for (const line of hostileYaml.split(/\r?\n/)) {
    if (!line.includes('!!js')) continue;
    const value = line.replace(/^\s*[^:]+:\s*/, '').trim();
    assert.ok((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'")),
      `NS4: !!js payload must stay inside a quoted YAML scalar: ${line}`);
  }

  const patchPath = path.join(os.tmpdir(), 'sdw-dsh-patch-check.yml');
  const dshDispatch = harnessAdapters.formatDispatch('dsh', {
    taskId: 'task-13',
    role: 'test',
    promptFile: '.sdw/state/task.prompt.md',
    model: 'opencode-go/deepseek-v4.1-flash',
    effort: 'high'
  }, { patchPath });
  assert.ok(dshDispatch.command.includes('--patch') && dshDispatch.command.includes(patchPath),
    `AC2: dsh formatDispatch must include --patch <file>: ${dshDispatch.command}`);

  // 00536 AC4 / NS4: pi-ai provider route and saved credentials in the dsh patch.
  const dshPatchBlock = (content, id) => {
    const lines = String(content || '').split(/\r?\n/);
    const start = lines.findIndex((line) => new RegExp(`^\\s*-\\s*id:\\s*["']?${id}["']?\\s*$`).test(line));
    if (start < 0) return null;
    let end = lines.length;
    for (let i = start + 1; i < lines.length; i += 1) {
      if (/^\s*-\s*id:/.test(lines[i])) { end = i; break; }
    }
    return lines.slice(start, end).join('\n');
  };
  for (const model of ['opencode-go/deepseek-v4.1-flash', 'opencode-go/beam-contributor']) {
    const yaml = harnessAdapters.buildDshPatchYaml({ model, effort: 'high' });
    const piAi = dshPatchBlock(yaml, 'llm-pi-ai');
    const credentials = dshPatchBlock(yaml, 'credentials');
    assert.ok(piAi, `AC4: patch for ${model} must declare llm-pi-ai: ${yaml}`);
    assert.match(piAi, /^\s*providers:\s*$/m, `AC4: llm-pi-ai must declare providers: ${yaml}`);
    assert.match(piAi, /^\s*["']?opencode-go["']?:\s*\{\}\s*$/m,
      `AC4: llm-pi-ai.config.providers must activate "opencode-go": ${yaml}`);
    assert.ok(credentials, `AC4: patch for ${model} must declare credentials: ${yaml}`);
    assert.match(credentials, /^\s*disabled:\s*false\s*$/m,
      `AC4: credentials must be re-enabled (disabled: false) for ${model}: ${yaml}`);
  }

  const hostileProvider = 'evil\n  injected: !!js/function "process.exit(1)"';
  const hostileProviderYaml = harnessAdapters.buildDshPatchYaml({
    model: `${hostileProvider}/model-x`,
    effort: 'high'
  });
  assert.ok(!/^\s*injected:/m.test(hostileProviderYaml),
    `NS4: hostile provider must not create a YAML key: ${hostileProviderYaml}`);
  const hostileUnquoted = hostileProviderYaml.replace(/"(?:\\.|[^"\\])*"|'(?:''|[^'])*'/g, '');
  assert.ok(!hostileUnquoted.includes('!!js'),
    `NS4: !!js in provider must stay inside a quoted YAML scalar: ${hostileProviderYaml}`);
  assert.match(dshPatchBlock(hostileProviderYaml, 'agent-default-model') || '',
    /^\s*model:\s*["']?model-x["']?\s*$/m,
    `NS4: model segment must remain intact: ${hostileProviderYaml}`);

  // 00536 AC5: dsh formatDispatch is non-interactive with role-appropriate permission mode.
  const dshRoleModes = {
    judge: 'read-only',
    reviewer: 'read-only',
    implement: 'workspace-write',
    test: 'workspace-write',
    fixer: 'workspace-write'
  };
  for (const [dshRole, mode] of Object.entries(dshRoleModes)) {
    const cmd = harnessAdapters.formatDispatch('dsh', {
      taskId: '00536',
      role: dshRole,
      promptFile: '.sdw/state/task.prompt.md',
      model: 'opencode-go/deepseek-v4.1-flash',
      effort: 'high'
    }, { patchPath }).command;
    assert.ok(cmd.includes('--approval-policy never'),
      `AC5: dsh formatDispatch for ${dshRole} must pass --approval-policy never: ${cmd}`);
    assert.ok(cmd.includes(`--permission-mode ${mode}`),
      `AC5: dsh formatDispatch for ${dshRole} must pass --permission-mode ${mode}: ${cmd}`);
  }
});

await parent.test('00536 CR-001 / CR-002: dsh --patch and followUpRootFlag shell-escape $ and backticks, and #effort suffix applies when effort is absent or default', () => {
  // CR-001: dsh --patch escapes \, ", $, and ` consistently with escapedPromptText and quoteShellValue.
  const hostilePatchPath = '/tmp/opencode/probe-$HOME`id`-"q"\\x.yml';
  const expectedEscaped = '/tmp/opencode/probe-\\$HOME\\`id\\`-\\"q\\"\\\\x.yml';
  for (const [label, taskCtx, opts] of [
    ['options.patchPath', { taskId: 'cr1', role: 'test', promptFile: '.sdw/state/p.md' }, { patchPath: hostilePatchPath }],
    ['options.patchFile', { taskId: 'cr1', role: 'test', promptFile: '.sdw/state/p.md' }, { patchFile: hostilePatchPath }],
    ['taskContext.patchPath', { taskId: 'cr1', role: 'test', promptFile: '.sdw/state/p.md', patchPath: hostilePatchPath }, {}],
    ['taskContext.patchFile', { taskId: 'cr1', role: 'test', promptFile: '.sdw/state/p.md', patchFile: hostilePatchPath }, {}]
  ]) {
    const cmd = harnessAdapters.formatDispatch('dsh', taskCtx, opts).command;
    assert.ok(cmd.includes(`--patch "${expectedEscaped}"`),
      `CR-001 (${label}): --patch must escape \\, ", $, and \`: ${cmd}`);
    assert.ok(!cmd.includes('$HOME`id`'),
      `CR-001 (${label}): unescaped $HOME or backticks must never appear in command: ${cmd}`);
  }

  // CR-001 sibling sweep: followUpRootFlag escapes $, `, ", \ in sandbox root paths.
  const sandboxParentDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-cr001-'));
  try {
    const hostileRoot = path.join(sandboxParentDir, 'probe-$HOME`id`');
    const markerDir = path.join(hostileRoot, '.sdw', 'sandbox');
    fs.mkdirSync(markerDir, { recursive: true });
    fs.writeFileSync(path.join(markerDir, '.sandbox-marker.json'), JSON.stringify({ runId: 'run-cr001' }), 'utf8');
    const rootFlag = harnessAdapters.followUpRootFlag(hostileRoot);
    assert.ok(rootFlag.includes('probe-\\$HOME\\`id\\`'),
      `CR-001 sibling: followUpRootFlag must escape $ and backticks: ${rootFlag}`);
    assert.ok(!rootFlag.includes('probe-$HOME`id`'),
      `CR-001 sibling: unescaped $HOME or backticks must not appear in followUpRootFlag: ${rootFlag}`);
  } finally {
    fs.rmSync(sandboxParentDir, { recursive: true, force: true });
  }

  // CR-002: parseDshModelRef returns suffixEffort on every return path and preserves INV2 for current#effort.
  assert.deepEqual(harnessAdapters.parseDshModelRef('opencode-go/beam-contributor#max'),
    { provider: 'opencode-go', model: 'beam-contributor', suffixEffort: 'max' });
  assert.deepEqual(harnessAdapters.parseDshModelRef('opencode-go/beam-contributor#HIGH'),
    { provider: 'opencode-go', model: 'beam-contributor', suffixEffort: 'high' });
  assert.deepEqual(harnessAdapters.parseDshModelRef('opencode-go/beam-contributor#default'),
    { provider: 'opencode-go', model: 'beam-contributor', suffixEffort: null });
  assert.deepEqual(harnessAdapters.parseDshModelRef('opencode-go/beam-contributor#bogus'),
    { provider: 'opencode-go', model: 'beam-contributor', suffixEffort: null });
  assert.deepEqual(harnessAdapters.parseDshModelRef('opencode-go/beam-contributor#max#extra'),
    { provider: 'opencode-go', model: 'beam-contributor', suffixEffort: null });
  assert.deepEqual(harnessAdapters.parseDshModelRef('deepseek-reasoner#xhigh'),
    { provider: null, model: 'deepseek-reasoner', suffixEffort: 'xhigh' });
  assert.deepEqual(harnessAdapters.parseDshModelRef('/deepseek-reasoner#medium'),
    { provider: null, model: 'deepseek-reasoner', suffixEffort: 'medium' });
  assert.deepEqual(harnessAdapters.parseDshModelRef('current#max'),
    { provider: null, model: null, suffixEffort: null });
  assert.deepEqual(harnessAdapters.parseDshModelRef('#max'),
    { provider: null, model: null, suffixEffort: null });
  assert.deepEqual(harnessAdapters.parseDshModelRef(null),
    { provider: null, model: null, suffixEffort: null });

  // CR-002: buildDshPatchYaml applies ranked #suffix when effort is absent, empty, or "default";
  // explicit ranked effort still wins; invalid/default suffixes and current#effort stay safe.
  for (const tc of [
    { label: 'effort=default', input: { model: 'opencode-go/beam-contributor#max', effort: 'default' }, expected: 'max' },
    { label: 'effort=undefined', input: { model: 'opencode-go/beam-contributor#xhigh' }, expected: 'xhigh' },
    { label: 'effort=empty', input: { model: 'opencode-go/beam-contributor#high', effort: '' }, expected: 'high' },
    { label: 'slashless+default', input: { model: 'deepseek-reasoner#medium', effort: 'default' }, expected: 'medium' },
    { label: 'explicit ranked overrides suffix', input: { model: 'opencode-go/beam-contributor#max', effort: 'low' }, expected: 'low' },
    { label: 'non-ranked #default suffix', input: { model: 'opencode-go/beam-contributor#default', effort: 'default' }, expected: null },
    { label: 'non-ranked #bogus suffix', input: { model: 'opencode-go/beam-contributor#bogus', effort: 'default' }, expected: null },
    { label: 'explicit invalid effort does not fall back', input: { model: 'opencode-go/beam-contributor#max', effort: 'bogus' }, expected: null }
  ]) {
    const yaml = harnessAdapters.buildDshPatchYaml(tc.input);
    assert.ok(yaml.includes('agent-default-model'), `CR-002 (${tc.label}): expected patch YAML: ${yaml}`);
    if (tc.expected) {
      assert.match(yaml, new RegExp(`reasoningEffort:\\s*"${tc.expected}"`),
        `CR-002 (${tc.label}): expected reasoningEffort "${tc.expected}": ${yaml}`);
    } else {
      assert.ok(!/reasoningEffort:/.test(yaml),
        `CR-002 (${tc.label}): expected no reasoningEffort: ${yaml}`);
    }
  }
  const positionalYaml = harnessAdapters.buildDshPatchYaml('opencode-go/beam-contributor#max', 'default');
  assert.match(positionalYaml, /reasoningEffort:\s*"max"/,
    `CR-002 positional signature must preserve #max with effort=default: ${positionalYaml}`);
  assert.equal(harnessAdapters.buildDshPatchYaml({ model: 'current#max', effort: 'default' }), '',
    'CR-002 / INV2: current#max must emit no patch override');
});

await parent.test('00199 CR-001: empty-string effort/requestedEffort falls through to llmConfig, subagent default, and low', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');
  const configHigh = { llmConfig: { implement: { model: 'm', effort: 'high' } } };
  const configDefault = { harness: { subagent: { defaultEffort: 'medium' } } };

  for (const field of ['effort', 'requestedEffort']) {
    const opencode = harnessAdapters.formatDispatch('opencode', {
      role: 'implement',
      promptFile: 'p.md',
      model: 'm',
      [field]: ''
    }, { config: configHigh });
    assert.equal(opencode.effort, 'high', `opencode must fall through for empty ${field}`);
    assert.ok(opencode.command.includes('-m m#high') && !opencode.command.includes('--variant'), `opencode command missing -m m#high for empty ${field}: ${opencode.command}`);

    const muse = harnessAdapters.formatDispatch('muse', {
      role: 'implement',
      promptFile: 'p.md',
      model: 'm',
      [field]: ''
    }, { config: configHigh });
    assert.equal(muse.effort, 'high', `muse must fall through for empty ${field}`);
    assert.ok(muse.command.includes('--reasoning-effort high'), `muse command missing --reasoning-effort high for empty ${field}: ${muse.command}`);

    const antigravity = harnessAdapters.formatDispatch('antigravity', {
      role: 'implement',
      promptFile: 'p.md',
      model: 'gemini-helium',
      [field]: ''
    }, { config: configDefault });
    assert.equal(antigravity.effort, 'medium', `antigravity must fall through to subagent defaultEffort for empty ${field}`);
    assert.ok(antigravity.command.includes('--effort medium'), `antigravity command missing --effort medium for empty ${field}: ${antigravity.command}`);

    const fallback = harnessAdapters.formatDispatch('opencode', {
      role: 'implement',
      promptFile: 'p.md',
      model: 'm',
      [field]: ''
    }, {});
    assert.equal(fallback.effort, 'low', `empty ${field} must fall back to 'low' when no config effort is set`);
  }
});

await parent.test('00199 AC15: orchestrator_protocol.md documents updated Antigravity session markers and agy -p dispatch contract', () => {
  const protocolPath = path.resolve(__dirname, '../skills/sdw-run/references/orchestrator_protocol.md');
  const content = fs.readFileSync(protocolPath, 'utf8');
  for (const marker of [
    'ANTIGRAVITY_CONVERSATION_ID',
    'ANTIGRAVITY_ROOT_CONVERSATION_ID',
    'ANTIGRAVITY_TRAJECTORY_ID',
    'ANTIGRAVITY_AGENT'
  ]) {
    assert.ok(content.includes(marker), `orchestrator_protocol.md must document ${marker}`);
  }
  assert.ok(content.includes('--disable-slash-commands'), 'orchestrator_protocol.md must document --disable-slash-commands');
  assert.ok(content.includes('--mode'), 'orchestrator_protocol.md must document --mode');
  assert.ok(content.includes('--print-timeout'), 'orchestrator_protocol.md must document --print-timeout');
});

await parent.test('00221 AC1/AC3: detected harness drives profile compatibility (generic env skips, antigravity session mismatches opencode profile)', () => {
  const llmConfig = require('../skills/sdw-config/scripts/llm_config.cjs');
  const profiles = JSON.parse(JSON.stringify(llmConfig.BUILTIN_PROFILES));
  const cfg = { activeProfile: 'opencode-cheaper', profiles };

  const genericEnv = {};
  const detectedGeneric = harnessAdapters.detectHarness(genericEnv, { homedir: fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-221-home-')) });
  assert.equal(detectedGeneric, 'generic');
  assert.deepEqual(llmConfig.validateProfileHarnessCompatibility(cfg, detectedGeneric), [],
    'generic harness must never block');

  const agyEnv = { ANTIGRAVITY_CONVERSATION_ID: 'ses-agy-221' };
  const detectedAgy = harnessAdapters.detectHarness(agyEnv);
  assert.equal(detectedAgy, 'antigravity');
  const mismatches = llmConfig.validateProfileHarnessCompatibility(cfg, detectedAgy);
  assert.ok(mismatches.length > 0, 'detected antigravity must mismatch the opencode profile');
  assert.ok(mismatches.every((m) => m.harness === 'antigravity' && m.profile === 'opencode-cheaper'));

  const ocEnv = { OPENCODE_SESSION_ID: 'ses-oc-221' };
  assert.equal(harnessAdapters.detectHarness(ocEnv), 'opencode');
  assert.deepEqual(
    llmConfig.validateProfileHarnessCompatibility(cfg, harnessAdapters.detectHarness(ocEnv)), [],
    'detected opencode harness must pass the opencode profile');

  // The canonical adapter name the compatibility helper reports is the
  // adapter ids the registry owns (agy alias normalizes to antigravity).
  assert.equal(harnessAdapters.resolveCanonicalAdapter('agy'), 'antigravity');
  assert.ok(llmConfig.validateProfileHarnessCompatibility(cfg, 'agy').length > 0);
});

// Spec 00406: the shared Tier 1 helper isolates detection from ambient env
// markers and installed-CLI filesystem markers, and the Tier 2 live gate
// skips cleanly (recorded via a fake context) without opt-in or CLI.
await parent.test('00406 AC1: pinHarnessEnv isolates detection from ambient env and installed CLI markers', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');
  const emptyHome = isolatedHome('sdw-00406-empty-home-');
  const agyHome = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00406-agy-home-'));
  fs.mkdirSync(path.join(agyHome, '.gemini', 'antigravity'), { recursive: true });
  const hostileBase = {
    PATH: process.env.PATH || '',
    HOME: agyHome,
    ANTIGRAVITY_CONVERSATION_ID: 'conv-hostile',
    OPENCODE_SESSION_ID: 'ses-hostile',
    DSH_USER_AGENT_SUFFIX: 'dsh-profile/headless',
    CLAUDE_CODE: '1',
    CLAUDECODE: '1'
  };
  // Sanity: the unpinned hostile fixture really does leak a host harness.
  assert.equal(harnessAdapters.detectHarness(hostileBase), 'antigravity',
    'unpinned hostile env + installed marker must detect the host harness');

  assert.equal(harnessAdapters.detectHarness(pinHarnessEnv('generic', hostileBase, { home: emptyHome })),
    'generic', 'generic pin must strip every ambient marker incl. installed-CLI home markers');
  assert.equal(harnessAdapters.detectHarness(pinHarnessEnv('opencode', hostileBase, { home: emptyHome })),
    'opencode', 'opencode pin must win over ambient antigravity markers');
  assert.equal(harnessAdapters.detectHarness(pinHarnessEnv('agy', hostileBase, { home: emptyHome })),
    'antigravity', 'agy alias must pin to antigravity');
  assert.equal(harnessAdapters.detectHarness(pinHarness(hostileBase, 'dsh')),
    'dsh', 'pinHarness env form must pin detection to dsh');
  assert.equal(harnessAdapters.detectHarness(cleanHarnessEnv({ ...hostileBase, NODE_TEST_CONTEXT: 'outer' }, { home: emptyHome })),
    'generic', 'clean env must drop the outer test-runner marker and all harness markers');
  const cleanedHostile = cleanHarnessEnv({ ...hostileBase, NODE_TEST_CONTEXT: 'outer' }, { home: emptyHome });
  assert.equal(cleanedHostile.CLAUDECODE, undefined,
    'CR-003: cleanHarnessEnv must strip the CLAUDECODE session marker (not a CLAUDE_* prefix)');
  assert.equal(harnessAdapters.detectHarness(cleanHarnessEnv({ CLAUDECODE: '1' }, { home: emptyHome }), { homedir: emptyHome }),
    'generic', 'CR-003: detection on a cleaned CLAUDECODE-only env must resolve generic');

  const cfg = pinHarness({ harness: { subagent: { defaultModel: 'x-model' } } }, 'dsh');
  assert.equal(cfg.harness.adapter, 'dsh');
  assert.equal(cfg.harness.subagent.defaultModel, 'x-model', 'pinHarness must preserve other harness keys');
  assert.throws(() => pinHarness({}, 'not-a-harness'), /unknown harness adapter/,
    'unknown adapter names must fail, not fall back to host detection');
  assert.throws(() => pinHarnessEnv('not-a-harness', {}), /unknown harness adapter/);
  assert.deepEqual([...harnessHelper.CANONICAL_ADAPTERS].sort(),
    [...harnessAdapters.CANONICAL_ADAPTERS].sort(),
    'helper canonical adapters must match the production registry exactly');
});
});

test('00448 consolidated sdw_harness_adapters group 1 (2 cases)', async (parent) => {
await parent.test('00406 AC3: live harness gate skips cleanly without opt-in or CLI, and CLI lookup is boolean', () => {
  const skips = [];
  const recorder = { skip: (message) => skips.push(message) };
  const ranWithoutOptIn = skipUnlessLiveHarness(recorder, 'opencode', {
    env: { PATH: process.env.PATH || '' }
  });
  assert.equal(ranWithoutOptIn, false, 'live test must not run without SDW_HARNESS_LIVE opt-in');
  assert.equal(skips.length, 1, 'the gate must record exactly one skip');
  assert.match(skips[0], /SDW_HARNESS_LIVE=opencode/, `skip reason must name the opt-in: ${skips[0]}`);

  const skips2 = [];
  const ranWithoutCli = skipUnlessLiveHarness({ skip: (message) => skips2.push(message) }, 'opencode', {
    env: { PATH: '', SDW_HARNESS_LIVE: 'opencode' },
    candidates: []
  });
  assert.equal(ranWithoutCli, false, 'live test must not run when the CLI is absent');
  assert.equal(skips2.length, 1, 'the gate must record exactly one skip');
  assert.match(skips2[0], /opencode/, `skip reason must name the missing CLI: ${skips2[0]}`);

  assert.equal(typeof hasLiveHarnessCli('opencode'), 'boolean');
  assert.equal(hasLiveHarnessCli('not-a-harness'), false);
  assert.equal(hasLiveHarnessCli('generic'), false, 'generic has no live CLI');
  assert.equal(hasLiveHarnessCli('opencode', { env: { PATH: '' }, candidates: [] }), false,
    'empty PATH with no candidates must report the CLI absent');
});

// Spec 00414: pinHarness must classify marker-only env stubs (no CONFIG_KEYS,
// no PATH/HOME/etc.) as env form, stripping hostile harness markers and
// pinning only the target adapter marker, while {} and CONFIG_KEYS objects
// keep the config form with harness.adapter set.
await parent.test('00414 AC1/AC2/AC3: pinHarness treats marker-only env stubs as env and keeps config forms', () => {
  // Env form: single hostile marker, no config or classic env keys.
  const single = pinHarness({ ANTIGRAVITY_AGENT: '1' }, 'opencode');
  assert.deepEqual(single, { OPENCODE_SESSION_ID: 'pinned-opencode' },
    'marker-only env stub must strip the hostile marker, pin the target marker, and add no harness key');

  // Env form: every named harness env key is stripped; non-hostile keys stay.
  for (const env of [
    { OPENCODE: '1' },
    { OPENCODE_SESSION_ID: 'hostile-session' },
    { AI_AGENT: 'hostile-agent' },
    { ANTIGRAVITY_AGENT: '1', OPENCODE_SESSION_ID: 'hostile-session', AI_AGENT: 'hostile-agent', FOO: 'bar' }
  ]) {
    const out = pinHarness(env, 'opencode');
    assert.equal(out.OPENCODE_SESSION_ID, 'pinned-opencode',
      `env stub ${JSON.stringify(env)} must receive only the pinned opencode marker`);
    assert.ok(!('harness' in out), 'env form must not attach a harness config key');
    assert.ok(!('ANTIGRAVITY_AGENT' in out), 'hostile ANTIGRAVITY_AGENT must be stripped');
    assert.ok(!('OPENCODE' in out), 'hostile bare OPENCODE flag must be stripped');
    assert.ok(!('AI_AGENT' in out), 'hostile AI_AGENT marker must be stripped');
  }
  assert.equal(pinHarness({ ANTIGRAVITY_AGENT: '1', FOO: 'bar' }, 'opencode').FOO, 'bar',
    'non-hostile env keys must be preserved in env form');
  assert.deepEqual(pinHarness({ ANTIGRAVITY_AGENT: '1' }, 'generic'), {},
    'generic pin of a marker-only stub must strip the marker and set no marker');

  // Config form preserved: empty object and CONFIG_KEYS objects.
  assert.deepEqual(pinHarness({}, 'opencode'), { harness: { adapter: 'opencode' } },
    'empty object must keep config form with harness.adapter set');
  assert.deepEqual(pinHarness({ activeProfile: 'opencode' }, 'opencode'),
    { activeProfile: 'opencode', harness: { adapter: 'opencode' } },
    'activeProfile config must keep config form with harness.adapter set');
  assert.equal(pinHarness({ profiles: {} }, 'opencode').harness.adapter, 'opencode',
    'profiles config must keep config form with harness.adapter set');
  assert.equal(pinHarness({ ANTIGRAVITY_AGENT: '1', activeProfile: 'opencode' }, 'opencode').harness.adapter,
    'opencode', 'CONFIG_KEYS must take precedence over harness env keys');

  // Negative scenario: unknown adapter still throws for a marker-only stub.
  assert.throws(() => pinHarness({ ANTIGRAVITY_AGENT: '1' }, 'bogus-harness'),
    /unknown harness adapter/, 'marker-only env stub with bogus adapter must throw');
});

await parent.test('00515 AC3 / NS3: unified host detection requires direct session evidence', async (t) => {
  const llmConfig = require('../skills/sdw-config/scripts/llm_config.cjs');
  const bareHome = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00515-bare-home-'));
  const installHome = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00515-install-home-'));
  t.after(() => {
    fs.rmSync(bareHome, { recursive: true, force: true });
    fs.rmSync(installHome, { recursive: true, force: true });
  });

  fs.mkdirSync(path.join(installHome, '.dsh', 'profiles'), { recursive: true });
  fs.mkdirSync(path.join(installHome, '.gemini', 'antigravity'), { recursive: true });
  fs.mkdirSync(path.join(installHome, '.config', 'muse'), { recursive: true });

  await t.test('NS3 / AC3: ambient-only env vars resolve generic in both detectHarness and detectHostHarness', () => {
    const ambientCases = [
      { label: 'OPENCODE_CONFIG', env: { HOME: bareHome, OPENCODE_CONFIG: '/tmp/opencode.json' } },
      { label: 'OPENCODE_CONFIG_DIR', env: { HOME: bareHome, OPENCODE_CONFIG_DIR: '/tmp/opencode' } },
      { label: 'OPENCODE_API_KEY', env: { HOME: bareHome, OPENCODE_API_KEY: 'key-only' } },
      { label: 'CURSOR_API_KEY', env: { HOME: bareHome, CURSOR_API_KEY: 'key-only' } },
      { label: 'CLAUDE_CODE_USE_BEDROCK', env: { HOME: bareHome, CLAUDE_CODE_USE_BEDROCK: '1' } },
      { label: 'MUSE_TOKEN', env: { HOME: bareHome, MUSE_TOKEN: 'tok' } },
      { label: 'DSH_HOME', env: { HOME: bareHome, DSH_HOME: '/tmp/dsh' } }
    ];
    for (const tc of ambientCases) {
      assert.equal(harnessAdapters.detectHarness(tc.env, { homedir: bareHome }), 'generic',
        `${tc.label}: detectHarness must return generic without direct session evidence`);
      assert.equal(llmConfig.detectHostHarness({ harness: { adapter: 'auto' } }, tc.env), 'generic',
        `${tc.label}: detectHostHarness must return generic without direct session evidence`);
    }

    const dispatch = harnessAdapters.formatDispatch('auto', {
      taskId: 'task-ns3',
      promptFile: '.sdw/state/00515/task.prompt.md'
    }, { env: { HOME: bareHome, OPENCODE_CONFIG: '/tmp/opencode.json' }, homedir: bareHome });
    assert.equal(dispatch.harness, 'generic', 'NS3: auto dispatch with only OPENCODE_CONFIG must fall back to generic');
    assert.equal(dispatch.mode, 'instruction', 'NS3: generic fallback must remain instruction mode');
  });

  await t.test('AC3: filesystem install markers alone without session env resolve generic', () => {
    const env = { HOME: installHome };
    assert.equal(harnessAdapters.detectHarness(env, { homedir: installHome }), 'generic',
      'install markers alone must not detect a running host harness');
    assert.equal(llmConfig.detectHostHarness({ harness: { adapter: 'auto' } }, env), 'generic',
      'llm_config.detectHostHarness must agree and return generic for install markers alone');
  });

  await t.test('AC3: direct session evidence agrees across detectHarness and detectHostHarness', () => {
    const sessionCases = [
      { env: { HOME: installHome, OPENCODE_SESSION_ID: 'oc-1' }, expected: 'opencode' },
      { env: { HOME: installHome, ANTIGRAVITY_CONVERSATION_ID: 'agy-1' }, expected: 'antigravity' },
      { env: { HOME: installHome, ANTIGRAVITY_ROOT_CONVERSATION_ID: 'agy-root' }, expected: 'antigravity' },
      { env: { HOME: installHome, ANTIGRAVITY_TRAJECTORY_ID: 'agy-traj' }, expected: 'antigravity' },
      { env: { HOME: installHome, ANTIGRAVITY_AGENT: '1' }, expected: 'antigravity' },
      { env: { HOME: installHome, CURSOR_SDK_SESSION_ID: 'csdk-1' }, expected: 'cursor-sdk' }
    ];
    for (const tc of sessionCases) {
      assert.equal(harnessAdapters.detectHarness(tc.env, { homedir: installHome }), tc.expected);
      assert.equal(llmConfig.detectHostHarness({ harness: { adapter: 'auto' } }, tc.env), tc.expected);
    }
  });

  await t.test('AC11: formatHostNativeDispatch renders concrete opencode and antigravity subagent blocks naming model and effort with generic fallback', () => {
    assert.equal(typeof harnessAdapters.formatHostNativeDispatch, 'function',
      'AC11: harness_adapters.cjs must export formatHostNativeDispatch');

    // Replace the model token before the host token: model ids can contain
    // the host name (e.g. `generic-model`, `opencode-go/...`), and replacing
    // the host first would mask a literal <MODEL> placeholder in the output.
    const normalizeBlock = (text, host, model, effort) => String(text || '')
      .split(model).join('<MODEL>')
      .split(host).join('<HOST>')
      .split(effort).join('<EFFORT>')
      .replace(/\s+/g, ' ')
      .trim();

    const extractText = (out) => {
      assert.ok(out && typeof out === 'object', 'formatHostNativeDispatch must return an object');
      assert.equal(out.dispatchChannel, 'host-subagent', 'AC11: dispatchChannel must be host-subagent');
      const body = out.instruction || out.block || out.text || '';
      assert.equal(typeof body, 'string', 'AC11: output must expose instruction/block text');
      assert.ok(body.length > 0, 'AC11: host-native instruction block must be non-empty');
      assert.ok(!body.includes('sdw_runner.cjs'), `AC11: host-native block must omit sdw_runner.cjs: ${body}`);
      return body;
    };

    const oc = harnessAdapters.formatHostNativeDispatch('opencode', {
      role: 'implement',
      model: 'opencode-go/beam-contributor',
      effort: 'high',
      promptFile: '.sdw/state/00515/task.prompt.md'
    });
    const ocText = extractText(oc);
    assert.equal(oc.harness, 'opencode');
    assert.equal(oc.model, 'opencode-go/beam-contributor');
    assert.equal(oc.effort, 'high');
    assert.ok(ocText.includes('opencode-go/beam-contributor'), `AC11: opencode block must name resolved model: ${ocText}`);
    assert.ok(ocText.includes('high'), `AC11: opencode block must name resolved effort: ${ocText}`);

    const agy = harnessAdapters.formatHostNativeDispatch('antigravity', {
      role: 'implement',
      model: 'gemini-helium-medium',
      effort: 'medium',
      promptFile: '.sdw/state/00515/task.prompt.md'
    });
    const agyText = extractText(agy);
    assert.equal(agy.harness, 'antigravity');
    assert.equal(agy.model, 'gemini-helium-medium');
    assert.equal(agy.effort, 'medium');
    assert.ok(agyText.includes('gemini-helium-medium'), `AC11: antigravity block must name resolved model: ${agyText}`);
    assert.ok(agyText.includes('medium'), `AC11: antigravity block must name resolved effort: ${agyText}`);

    const agyCurrent = harnessAdapters.formatHostNativeDispatch('antigravity', {
      role: 'implement',
      model: 'current',
      effort: 'high',
      promptFile: '.sdw/state/00515/task.prompt.md'
    });
    const agyCurrentText = extractText(agyCurrent);
    assert.ok(agyCurrentText.includes('current'), `AC11: block must name resolved model even when "current": ${agyCurrentText}`);
    assert.ok(agyCurrentText.includes('high'), `AC11: block must name resolved effort even when model is "current": ${agyCurrentText}`);

    const cursorFallback = harnessAdapters.formatHostNativeDispatch('cursor', {
      role: 'implement',
      model: 'example-model',
      effort: 'high',
      promptFile: '.sdw/state/00515/task.prompt.md'
    });
    const cursorText = extractText(cursorFallback);
    assert.equal(cursorFallback.harness, 'cursor');
    assert.equal(cursorFallback.model, 'example-model');
    assert.equal(cursorFallback.effort, 'high');
    assert.ok(cursorText.includes('example-model'), `AC11: generic fallback must name resolved model: ${cursorText}`);
    assert.ok(cursorText.includes('high'), `AC11: generic fallback must name resolved effort: ${cursorText}`);

    const ocNorm = normalizeBlock(ocText, 'opencode', 'opencode-go/beam-contributor', 'high');
    const agyNorm = normalizeBlock(agyText, 'antigravity', 'gemini-helium-medium', 'medium');
    const cursorNorm = normalizeBlock(cursorText, 'cursor', 'example-model', 'high');
    assert.notEqual(ocNorm, agyNorm,
      `AC11: opencode and antigravity must emit distinct concrete instruction blocks, not a shared template.\nopencode: ${ocText}\nantigravity: ${agyText}`);
    assert.notEqual(ocNorm, cursorNorm,
      `AC11: opencode must emit a concrete block distinct from the generic fallback.\nopencode: ${ocText}\nfallback: ${cursorText}`);
    assert.notEqual(agyNorm, cursorNorm,
      `AC11: antigravity must emit a concrete block distinct from the generic fallback.\nantigravity: ${agyText}\nfallback: ${cursorText}`);

    const generic = harnessAdapters.formatHostNativeDispatch('generic', {
      role: 'implement',
      model: 'generic-model',
      effort: 'low',
      promptFile: '.sdw/state/00515/task.prompt.md'
    });
    const genericText = extractText(generic);
    assert.ok(genericText.includes('generic-model'), `AC11: generic runner must name the resolved model, not a placeholder: ${genericText}`);
    assert.ok(!genericText.includes('<MODEL>'), `AC11: generic runner must not hardcode the literal <MODEL> placeholder: ${genericText}`);
    const genericNorm = normalizeBlock(genericText, 'generic', 'generic-model', 'low');
    assert.equal(cursorNorm, genericNorm,
      `AC11: other matched hosts must reuse the generic contract fallback.\ncursor: ${cursorText}\ngeneric: ${genericText}`);
  });

  await t.test('00571 AC1 / NS1: each live Claude session marker detects claude-code across detectors and stripped or ambient-only env resolves generic', () => {
    const markerCases = [
      { label: 'CLAUDECODE', env: { CLAUDECODE: '1' } },
      { label: 'CLAUDE_CODE_ENTRYPOINT', env: { CLAUDE_CODE_ENTRYPOINT: 'cli' } },
      { label: 'CLAUDE_CODE_SESSION_ID', env: { CLAUDE_CODE_SESSION_ID: 'ses-claude-1' } },
      { label: 'legacy CLAUDE_CODE', env: { CLAUDE_CODE: '1' } },
      { label: 'legacy CLAUDE_PROJECT_DIR', env: { CLAUDE_PROJECT_DIR: '/project' } }
    ];
    for (const tc of markerCases) {
      const env = { HOME: bareHome, ...tc.env };
      assert.equal(harnessAdapters.detectHarness(env, { homedir: bareHome }), 'claude-code',
        `AC1 ${tc.label}: detectHarness must detect claude-code`);
      assert.equal(harnessAdapters.diagnoseHarness(env, { homedir: bareHome }).adapter, 'claude-code',
        `AC1 ${tc.label}: diagnoseHarness must detect claude-code`);
      assert.equal(llmConfig.detectSessionHarness(env), 'claude-code',
        `AC1 ${tc.label}: detectSessionHarness must detect claude-code`);
    }

    const diagnosed = harnessAdapters.diagnoseHarness({ HOME: bareHome, CLAUDECODE: '1' }, { homedir: bareHome });
    assert.ok(diagnosed.inspectedMarkers.some((marker) => String(marker).includes('CLAUDECODE')),
      'AC1: inspectedMarkers must include CLAUDECODE');
    assert.ok(diagnosed.inspectedMarkers.some((marker) => String(marker).includes('CLAUDE_CODE_ENTRYPOINT')),
      'AC1: inspectedMarkers must include CLAUDE_CODE_ENTRYPOINT');

    const liveEnv = {
      HOME: bareHome,
      CLAUDECODE: '1',
      CLAUDE_CODE_ENTRYPOINT: 'cli',
      CLAUDE_CODE_SESSION_ID: 'ses-claude-live'
    };
    const stripped = { ...liveEnv };
    delete stripped.CLAUDECODE;
    delete stripped.CLAUDE_CODE_ENTRYPOINT;
    delete stripped.CLAUDE_CODE_SESSION_ID;
    const negativeCases = [
      { label: 'all live session markers removed', env: stripped },
      { label: 'ambient CLAUDE_CODE_USE_BEDROCK only', env: { HOME: bareHome, CLAUDE_CODE_USE_BEDROCK: '1' } },
      { label: 'ambient ANTHROPIC_API_KEY only', env: { HOME: bareHome, ANTHROPIC_API_KEY: 'key-only' } },
      { label: 'stripped snapshot plus CLAUDE_CODE_USE_BEDROCK', env: { ...stripped, CLAUDE_CODE_USE_BEDROCK: '1' } },
      { label: 'stripped snapshot plus ANTHROPIC_API_KEY', env: { ...stripped, ANTHROPIC_API_KEY: 'key-only' } }
    ];
    for (const tc of negativeCases) {
      assert.equal(harnessAdapters.detectHarness(tc.env, { homedir: bareHome }), 'generic',
        `NS1 ${tc.label}: detectHarness must return exact generic`);
      assert.equal(harnessAdapters.diagnoseHarness(tc.env, { homedir: bareHome }).adapter, 'generic',
        `NS1 ${tc.label}: diagnoseHarness must return exact generic`);
      assert.equal(llmConfig.detectSessionHarness(tc.env), 'generic',
        `NS1 ${tc.label}: detectSessionHarness must return exact generic`);
    }
  });

  await t.test('00571 AC2 / NS2 / INV3: Claude host-subagent dispatch maps canonical IDs to aliases, omits default effort and current model override, and fails closed on unmapped IDs', () => {
    const body = (out) => String(out.instruction || out.block || out.text || '');
    const hasWord = (text, word) => new RegExp(`(?:^|[^A-Za-z0-9_/-])${word}(?:$|[^A-Za-z0-9_/-])`).test(text);
    const base = { role: 'implement', effort: 'high', promptFile: '.sdw/state/00515/task.prompt.md' };
    const mappingCases = [
      { model: 'claude-opus-6-1', alias: 'opus' },
      { model: 'claude-sonnet-4-5', alias: 'sonnet' },
      { model: 'claude-haiku-5-5', alias: 'haiku' },
      { model: 'claude-fable-5', alias: 'fable' },
      { model: 'opus', alias: 'opus' },
      { model: 'sonnet', alias: 'sonnet' },
      { model: 'haiku', alias: 'haiku' },
      { model: 'fable', alias: 'fable' }
    ];
    for (const tc of mappingCases) {
      const out = harnessAdapters.formatHostNativeDispatch('claude-code', { ...base, model: tc.model });
      assert.equal(out.harness, 'claude-code', `AC2 ${tc.model}: harness must be claude-code`);
      assert.equal(out.dispatchChannel, 'host-subagent', `AC2 ${tc.model}: dispatchChannel must be host-subagent`);
      const text = body(out);
      assert.ok(hasWord(text, tc.alias), `AC2 ${tc.model}: instruction must name Agent alias "${tc.alias}": ${text}`);
      if (tc.model === tc.alias) {
        assert.ok(!/\bclaude-(?:opus|sonnet|haiku|fable)-/i.test(text),
          `AC2 ${tc.model}: alias passthrough must not leak canonical claude-* prefix: ${text}`);
      } else {
        assert.ok(!text.includes(tc.model), `AC2 ${tc.model}: instruction must not pass canonical ID to Agent tool: ${text}`);
      }
    }

    const current = harnessAdapters.formatHostNativeDispatch('claude-code', { ...base, model: 'current' });
    assert.equal(current.dispatchChannel, 'host-subagent', 'AC2 current: dispatchChannel must be host-subagent');
    assert.ok(!/\bmodel\s*["']?(?:current|opus|sonnet|haiku|fable)["']?\b/i.test(body(current)),
      `AC2 current: instruction must omit explicit model override: ${body(current)}`);

    for (const effort of [undefined, null, 'default']) {
      const ctx = { ...base, model: 'claude-sonnet-4-5' };
      if (effort === undefined) delete ctx.effort;
      else ctx.effort = effort;
      const out = harnessAdapters.formatHostNativeDispatch('claude-code', ctx);
      assert.ok(!/\b(?:low|medium|high|xhigh|max)\b/i.test(body(out)),
        `INV3 effort=${String(effort)}: Claude host-subagent instruction must omit effort: ${body(out)}`);
    }
    for (const effort of ['low', 'medium', 'high', 'xhigh', 'max']) {
      const out = harnessAdapters.formatHostNativeDispatch('claude-code', { ...base, model: 'claude-sonnet-4-5', effort });
      assert.ok(hasWord(body(out), effort),
        `INV3 effort=${effort}: Claude host-subagent instruction must forward effort: ${body(out)}`);
    }

    for (const model of ['claude-unknown-9', 'opencode-go/beam-contributor', 'gemini-helium-medium']) {
      assert.throws(
        () => harnessAdapters.formatHostNativeDispatch('claude-code', { ...base, model }),
        (err) => {
          const msg = String((err && err.message) || err);
          return ['implement', model, 'opus', 'sonnet', 'haiku', 'fable'].every((token) => msg.includes(token));
        },
        `NS2 model=${model}: must throw fail-closed naming role, rejected model, and allowed aliases`
      );
    }
  });

  await t.test('00571 INV1: opencode and antigravity host-native blocks stay concrete and distinct from Claude', () => {
    const oc = harnessAdapters.formatHostNativeDispatch('opencode', {
      role: 'implement', model: 'opencode-go/beam-contributor', effort: 'high',
      promptFile: '.sdw/state/00515/task.prompt.md'
    });
    const agy = harnessAdapters.formatHostNativeDispatch('antigravity', {
      role: 'implement', model: 'gemini-helium-2', effort: 'medium',
      promptFile: '.sdw/state/00515/task.prompt.md'
    });
    assert.ok(String(oc.instruction).includes('opencode-go/beam-contributor'), 'INV1: opencode block must keep its resolved model');
    assert.ok(String(oc.instruction).includes('high'), 'INV1: opencode block must keep its effort');
    assert.ok(String(agy.instruction).includes('gemini-helium-2'), 'INV1: antigravity block must keep its resolved model');
    assert.ok(String(agy.instruction).includes('medium'), 'INV1: antigravity block must keep its effort');
  });

  await t.test('00571 CR-001: production prompt builders fail closed on unmapped Claude model IDs instead of rendering the rejected model', () => {
    const badMulti = { agent: 'claude', model: 'claude-unknown-9', effort: 'high', dispatchChannel: 'host-subagent' };
    const reviewEvaluator = require('../skills/sdw-run/scripts/review_evaluator.cjs');
    const scoreEvaluator = require('../skills/sdw-run/scripts/score_evaluator.cjs');
    assert.throws(
      () => reviewEvaluator.buildReviewerPrompt({
        slug: '00571-cr-fixture', runId: 'run-00571-cr', iteration: 1,
        diff: { files: [], bytes: 0, text: '' }, acs: [{ id: 'AC1', text: 'Do work.' }],
        multiAgent: badMulti
      }),
      /fail-closed/i, 'CR-001 reviewer prompt must throw fail-closed naming the unmapped Claude model');
    assert.throws(
      () => reviewEvaluator.buildFixerPrompt({
        slug: '00571-cr-fixture', runId: 'run-00571-cr', iteration: 1,
        findings: [], multiAgent: badMulti
      }),
      /fail-closed/i, 'CR-001 fixer prompt must throw fail-closed naming the unmapped Claude model');
    assert.throws(
      () => scoreEvaluator.buildJudgePrompt({
        slug: '00571-cr-fixture', acs: [{ id: 'AC1', text: 'Do work.' }],
        diff: { files: [], bytes: 0, truncated: false, text: '' },
        multiAgent: badMulti
      }),
      /fail-closed/i, 'CR-001 judge prompt must throw fail-closed naming the unmapped Claude model');

    const implRunner = require('../skills/sdw-run/scripts/implementation_runner.cjs');
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00571-cr-'));
    try {
      const task = {
        id: 'task-1-impl', role: 'implementation', title: 'Implement fixture',
        description: 'Work on the fixture.', coveredAcs: ['AC1'], dependencies: [],
        targetFiles: ['skills/example/fixture.cjs']
      };
      const baseOpts = {
        targetRoot: tmpDir,
        specSlug: '00571-cr-fixture',
        specPath: '.sdw/specs/00571-cr-fixture.md',
        runId: 'run-00571-cr',
        task,
        specAcs: [{ id: 'AC1', text: 'Do work.' }],
        env: { CLAUDECODE: '1' }
      };
      const claudeConfig = (implement) => ({
        enableMultiAgent: true,
        activeProfile: 'claude',
        profiles: { claude: { implement } }
      });
      assert.throws(
        () => implRunner.renderTaskPrompt({
          ...baseOpts,
          config: claudeConfig({ agent: 'claude', model: 'claude-unknown-9', effort: 'high' })
        }),
        /fail-closed/i, 'CR-001 implementation prompt must throw fail-closed naming the unmapped Claude model');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  await t.test('00571 CR-002: options effort is forwarded to claude --effort and the built-in low fallback is not explicit Claude effort', () => {
    const formatted = harnessAdapters.formatDispatch('claude-code', {
      role: 'implement', model: 'claude-sonnet-4-5', promptContent: 'do work'
    }, { effort: 'high' });
    assert.ok(formatted.command.includes('--effort high'),
      `CR-002: options.effort high must reach the Claude --effort flag verbatim: ${formatted.command}`);
    assert.ok(!formatted.command.includes('--effort low'),
      `CR-002: built-in low fallback must not override options.effort: ${formatted.command}`);

    const implRunner = require('../skills/sdw-run/scripts/implementation_runner.cjs');
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00571-cr2-'));
    try {
      const task = {
        id: 'task-1-impl', role: 'implementation', title: 'Implement fixture',
        description: 'Work on the fixture.', coveredAcs: ['AC1'], dependencies: [],
        targetFiles: ['skills/example/fixture.cjs']
      };
      const config = {
        enableMultiAgent: true,
        activeProfile: 'claude',
        profiles: { claude: { implement: { agent: 'claude', model: 'claude-sonnet-4-5' } } }
      };
      const baseOpts = {
        targetRoot: tmpDir,
        specSlug: '00571-cr-fixture',
        specPath: '.sdw/specs/00571-cr-fixture.md',
        runId: 'run-00571-cr',
        task,
        specAcs: [{ id: 'AC1', text: 'Do work.' }],
        config,
        env: { CLAUDECODE: '1' }
      };
      const fallbackRendered = implRunner.renderTaskPrompt({
        ...baseOpts, requestedEffort: 'low', effectiveEffort: 'low'
      });
      const fallbackPrompt = fs.readFileSync(fallbackRendered.promptFileAbs, 'utf8');
      assert.match(fallbackPrompt, /with Agent model alias "sonnet" and no explicit effort override/,
        'CR-002: unconfigured Claude host-subagent block must omit effort instead of rendering the low fallback');
      const explicitRendered = implRunner.renderTaskPrompt({ ...baseOpts, effort: 'high' });
      const explicitPrompt = fs.readFileSync(explicitRendered.promptFileAbs, 'utf8');
      assert.match(explicitPrompt, /with Agent model alias "sonnet" and effort "high"/,
        'CR-002: explicitly configured task effort must be forwarded to the Claude host-subagent block');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  await t.test('00571 CR-004: harness protocol and sdw-config skill document current Claude detection, dispatch flags, and claude-aliases catalog', () => {
    const repoRoot = path.resolve(__dirname, '..');
    const protocol = fs.readFileSync(path.join(repoRoot, 'skills', 'sdw-run', 'references', 'orchestrator_protocol.md'), 'utf8');
    assert.ok(protocol.includes('CLAUDECODE'), 'CR-004: protocol must name the CLAUDECODE session marker');
    assert.ok(protocol.includes('CLAUDE_CODE_ENTRYPOINT'), 'CR-004: protocol must name CLAUDE_CODE_ENTRYPOINT');
    assert.ok(protocol.includes('CLAUDE_CODE_SESSION_ID'), 'CR-004: protocol must name CLAUDE_CODE_SESSION_ID');
    assert.ok(protocol.includes('[--effort <level>]'), 'CR-004: protocol claude-code dispatch bullet must document the conditional --effort flag');
    assert.ok(protocol.includes('--permission-prompts none'), 'CR-004: protocol must document --permission-prompts none');
    assert.ok(protocol.includes('--permission-mode'), 'CR-004: protocol must document per-role --permission-mode');
    const skill = fs.readFileSync(path.join(repoRoot, 'skills', 'sdw-config', 'SKILL.md'), 'utf8');
    assert.ok(skill.includes('claude-aliases'), 'CR-004: sdw-config SKILL.md catalog order must include the claude-aliases source');
  });
});

await parent.test('00573 AC1-AC3: pluggable SdwRunnerBase contract, registry, fail-closed hooks, and byte-identical dispatch', async (t) => {
  const EXPECTED_RUNNER_IDS = [
    'antigravity',
    'dsh',
    'claude-code',
    'cursor-sdk',
    'cursor',
    'opencode',
    'muse',
    'generic'
  ];
  const EXPECTED_CLAUDE_ANTHROPIC_ALLOWLIST = [
    'ANTHROPIC_API_KEY',
    'ANTHROPIC_AUTH_TOKEN',
    'ANTHROPIC_BASE_URL',
    'ANTHROPIC_CUSTOM_HEADERS',
    'ANTHROPIC_MODEL',
    'ANTHROPIC_SMALL_FAST_MODEL',
    'ANTHROPIC_DEFAULT_OPUS_MODEL',
    'ANTHROPIC_DEFAULT_SONNET_MODEL',
    'ANTHROPIC_DEFAULT_HAIKU_MODEL',
    'ANTHROPIC_DEFAULT_FABLE_MODEL'
  ];
  const runnersDir = path.resolve(__dirname, '..', 'skills', 'sdw-run', 'scripts', 'runners');
  const loadRunnerModules = () => ({
    base: require(path.join(runnersDir, 'base_runner.cjs')),
    registry: require(path.join(runnersDir, 'registry.cjs'))
  });

  await t.test('AC2 / NS1: createRunner rejects unknown, empty, and non-string agent ids without falling back to generic', () => {
    const { base, registry } = loadRunnerModules();
    const { SdwRunnerBase } = base;
    const { createRunner, listRunners } = registry;

    assert.deepEqual(
      listRunners().map((runner) => runner.descriptor.id),
      EXPECTED_RUNNER_IDS,
      'AC2: registry must preserve the exact 8-agent precedence order'
    );

    const invalidInputs = [
      { value: 'nonexistent-agent', token: 'nonexistent-agent' },
      { value: '', token: null },
      { value: '   ', token: null },
      { value: null, token: null },
      { value: undefined, token: null },
      { value: 123, token: '123' }
    ];
    for (const tc of invalidInputs) {
      assert.throws(
        () => createRunner(tc.value, {}),
        (err) => {
          const msg = String((err && err.message) || err);
          if (tc.token && !msg.includes(tc.token)) return false;
          return EXPECTED_RUNNER_IDS.every((id) => msg.includes(id));
        },
        `NS1: createRunner(${JSON.stringify(tc.value)}) must fail closed naming offending value and allowed agents`
      );
    }

    const aliasCases = [
      ['agy', 'antigravity'],
      ['deepseek-harness', 'dsh'],
      ['claude', 'claude-code'],
      ['cursor-sdk-engine', 'cursor-sdk'],
      ['cursor-cli', 'cursor'],
      ['grok', 'cursor'],
      ['opencode2', 'opencode'],
      ['meta-muse', 'muse'],
      ['unknown', 'generic']
    ];
    for (const [alias, expectedId] of aliasCases) {
      const runner = createRunner(alias, {});
      assert.ok(runner instanceof SdwRunnerBase, `AC2: alias "${alias}" must return an SdwRunnerBase instance`);
      assert.equal(runner.descriptor.id, expectedId, `AC2: alias "${alias}" must resolve to "${expectedId}"`);
    }
  });

  await t.test('AC2 / NS2: SdwRunnerBase and incomplete subclasses fail closed on missing descriptor, buildArgv, and formatHostNative', () => {
    const { base } = loadRunnerModules();
    const { SdwRunnerBase } = base;

    class MissingDescriptorRunner extends SdwRunnerBase {}
    assert.throws(
      () => new MissingDescriptorRunner(),
      (err) => {
        const msg = String((err && err.message) || err);
        return msg.includes('descriptor') && msg.includes('MissingDescriptorRunner');
      },
      'NS2: subclass omitting descriptor must throw naming descriptor and class name'
    );

    class MinimalIncompleteRunner extends SdwRunnerBase {
      static descriptor = {
        id: 'minimal-incomplete',
        aliases: [],
        binary: null,
        supportsCli: false,
        supportsHostSubagent: false,
        supportsEffort: false,
        supportsModelOverride: false
      };
    }
    const incomplete = new MinimalIncompleteRunner();
    for (const method of ['buildArgv', 'formatHostNative']) {
      assert.throws(
        () => incomplete[method]({}),
        (err) => {
          const msg = String((err && err.message) || err);
          return msg.includes(method) && msg.includes('MinimalIncompleteRunner');
        },
        `NS2: calling unimplemented ${method}() must throw naming method and class name`
      );
    }
  });

  await t.test('AC2 / NS6: registerRunner rejects duplicate canonical id, duplicate alias, and invalid descriptor and cleans up via unregisterRunner', () => {
    const { base, registry } = loadRunnerModules();
    const { SdwRunnerBase } = base;
    const { registerRunner, unregisterRunner, createRunner, listRunners } = registry;

    class DuplicateIdRunner extends SdwRunnerBase {
      static descriptor = {
        id: 'opencode',
        aliases: [],
        binary: 'fake-oc',
        supportsCli: true,
        supportsHostSubagent: false,
        supportsEffort: false,
        supportsModelOverride: false
      };
      buildArgv() { return { binary: 'fake-oc', argv: [] }; }
      formatHostNative() { return { harness: 'opencode', dispatchChannel: 'host-subagent', mode: 'host-subagent', instruction: 'fake' }; }
    }
    assert.throws(() => registerRunner(DuplicateIdRunner), /opencode/,
      'NS6: registering duplicate canonical id must fail closed');

    class DuplicateAliasRunner extends SdwRunnerBase {
      static descriptor = {
        id: 'fake-dup-alias',
        aliases: ['agy'],
        binary: 'fake-agy',
        supportsCli: true,
        supportsHostSubagent: false,
        supportsEffort: false,
        supportsModelOverride: false
      };
      buildArgv() { return { binary: 'fake-agy', argv: [] }; }
      formatHostNative() { return { harness: 'fake-dup-alias', dispatchChannel: 'host-subagent', mode: 'host-subagent', instruction: 'fake' }; }
    }
    assert.throws(() => registerRunner(DuplicateAliasRunner), /agy/,
      'NS6: registering duplicate alias must fail closed');

    class InvalidDescriptorRunner extends SdwRunnerBase {
      static descriptor = { id: '', aliases: [] };
      buildArgv() { return { binary: null, argv: [] }; }
      formatHostNative() { return { harness: 'invalid', dispatchChannel: 'host-subagent', mode: 'host-subagent', instruction: 'fake' }; }
    }
    assert.throws(() => registerRunner(InvalidDescriptorRunner), /descriptor|id/i,
      'NS6: registering invalid descriptor must fail closed');

    class FakeCustomRunner extends SdwRunnerBase {
      static descriptor = {
        id: 'fake-custom-00573',
        aliases: ['fc573'],
        binary: 'fake-bin',
        supportsCli: true,
        supportsHostSubagent: true,
        supportsEffort: true,
        supportsModelOverride: true
      };
      buildArgv(ctx = {}) { return { binary: 'fake-bin', argv: ['run', ctx.promptText || ''] }; }
      formatHostNative() { return { harness: 'fake-custom-00573', dispatchChannel: 'host-subagent', mode: 'host-subagent', instruction: 'fake custom' }; }
      isModelCompatible() { return true; }
    }
    registerRunner(FakeCustomRunner);
    try {
      const created = createRunner('fc573', {});
      assert.equal(created.descriptor.id, 'fake-custom-00573');
      assert.deepEqual(created.buildArgv({ promptText: 'hello' }), { binary: 'fake-bin', argv: ['run', 'hello'] });
    } finally {
      unregisterRunner('fake-custom-00573');
    }
    assert.deepEqual(
      listRunners().map((runner) => runner.descriptor.id),
      EXPECTED_RUNNER_IDS,
      'NS6/INV5: unregisterRunner must restore the exact default 8-runner precedence order'
    );
  });

  await t.test('AC2 / INV1: runners directory is an acyclic leaf module graph requiring only built-ins and sibling runner modules', () => {
    assert.ok(fs.existsSync(runnersDir), 'INV1: skills/sdw-run/scripts/runners/ directory must exist');
    const files = fs.readdirSync(runnersDir).filter((name) => name.endsWith('.cjs')).sort();
    assert.ok(files.includes('base_runner.cjs'), 'INV1: base_runner.cjs must exist');
    assert.ok(files.includes('registry.cjs'), 'INV1: registry.cjs must exist');

    const forbiddenTargets = ['llm_config', 'sdw_config', 'harness_adapters', 'sdw_runner'];
    const requireRe = /require\(\s*['"]([^'"]+)['"]\s*\)/g;
    for (const file of files) {
      const src = fs.readFileSync(path.join(runnersDir, file), 'utf8');
      let match;
      while ((match = requireRe.exec(src)) !== null) {
        const spec = match[1];
        for (const forbidden of forbiddenTargets) {
          assert.ok(
            !spec.includes(forbidden),
            `INV1: ${file} must not require "${spec}" (cycle/layering violation with ${forbidden})`
          );
        }
        const isRelative = spec.startsWith('./') || spec.startsWith('../');
        if (isRelative) {
          assert.ok(
            spec.startsWith('./') && !spec.slice(2).includes('/'),
            `INV1: ${file} relative require "${spec}" must stay within skills/sdw-run/scripts/runners/`
          );
        }
      }
    }
  });

  await t.test('AC3 / NS3: ClaudeRunner.formatHostNative fails closed on unmappable models naming role, rejected model, and allowed aliases', () => {
    const { registry } = loadRunnerModules();
    const claudeRunner = registry.createRunner('claude-code', {});
    for (const model of ['opencode-go/beam-contributor', 'gemini-helium-high']) {
      assert.throws(
        () => claudeRunner.formatHostNative({
          role: 'implement',
          model,
          effort: 'high',
          promptFile: '.sdw/state/00573/task.prompt.md'
        }),
        (err) => {
          const msg = String((err && err.message) || err);
          return ['implement', model, 'opus, sonnet, haiku, fable'].every((token) => msg.includes(token));
        },
        `NS3: ClaudeRunner.formatHostNative must fail closed for "${model}" naming role, model, and allowed aliases`
      );
    }
  });

  await t.test('AC3 / NS4 / INV2: sanitizeEnv enforces exact allowlists and strips hostile/foreign vars across Claude, Cursor, and OpenCode', () => {
    const { registry } = loadRunnerModules();
    const hostileEnv = {
      PATH: '/usr/bin',
      HOME: '/home/tester',
      CLAUDECODE: '1',
      CLAUDE_CODE_ENTRYPOINT: 'cli',
      CLAUDE_CODE_SESSION_ID: 'ses-c',
      ANTHROPIC_ADMIN_KEY: 'must-strip',
      ANTHROPIC_EXTRA_SECRET: 'must-strip',
      OPENCODE_SESSION_ID: 'ses-oc',
      OPENCODE_RUN: '1',
      ANTIGRAVITY_CONVERSATION_ID: 'agy-1',
      CURSOR_API_KEY: 'cur-key',
      CURSOR_SDK_TOKEN: 'sdk-tok',
      NODE_TEST_CONTEXT: 'child-v8'
    };
    for (const key of EXPECTED_CLAUDE_ANTHROPIC_ALLOWLIST) {
      hostileEnv[key] = `val-${key}`;
    }

    const claudeEnv = registry.createRunner('claude-code', {}).sanitizeEnv(hostileEnv);
    for (const key of EXPECTED_CLAUDE_ANTHROPIC_ALLOWLIST) {
      assert.equal(claudeEnv[key], `val-${key}`, `INV2: ClaudeRunner must preserve allowlisted ${key}`);
    }
    assert.equal(claudeEnv.CLAUDE_CODE_ENTRYPOINT, 'cli', 'INV2: ClaudeRunner must preserve CLAUDE_*');
    assert.equal(claudeEnv.ANTHROPIC_ADMIN_KEY, undefined, 'NS4/INV2: ClaudeRunner must strip ANTHROPIC_ADMIN_KEY');
    assert.equal(claudeEnv.ANTHROPIC_EXTRA_SECRET, undefined, 'NS4/INV2: ClaudeRunner must strip arbitrary ANTHROPIC_*');
    assert.equal(claudeEnv.OPENCODE_SESSION_ID, undefined, 'NS4: ClaudeRunner must strip OPENCODE_SESSION_ID');
    assert.equal(claudeEnv.ANTIGRAVITY_CONVERSATION_ID, undefined, 'NS4: ClaudeRunner must strip ANTIGRAVITY_CONVERSATION_ID');
    assert.equal(claudeEnv.NODE_TEST_CONTEXT, undefined, 'INV2: sanitizeEnv must strip NODE_TEST_CONTEXT');

    const cursorEnv = registry.createRunner('cursor', {}).sanitizeEnv(hostileEnv);
    assert.equal(cursorEnv.CURSOR_API_KEY, 'cur-key', 'CursorRunner must keep CURSOR_API_KEY');
    assert.equal(cursorEnv.CURSOR_SDK_TOKEN, undefined, 'NS4: CursorRunner must strip CURSOR_SDK_TOKEN');
    assert.equal(cursorEnv.ANTHROPIC_API_KEY, undefined, 'INV2: CursorRunner must strip ANTHROPIC_API_KEY');
    assert.equal(cursorEnv.CLAUDECODE, undefined, 'INV2: CursorRunner must strip CLAUDECODE');

    const opencodeEnv = registry.createRunner('opencode', {}).sanitizeEnv(hostileEnv);
    assert.equal(opencodeEnv.OPENCODE_SESSION_ID, 'ses-oc', 'OpencodeRunner must keep OPENCODE_SESSION_ID');
    assert.equal(opencodeEnv.ANTIGRAVITY_CONVERSATION_ID, undefined, 'NS4: OpencodeRunner must strip ANTIGRAVITY_CONVERSATION_ID');
    assert.equal(opencodeEnv.ANTHROPIC_API_KEY, undefined, 'INV2: OpencodeRunner must strip ANTHROPIC_API_KEY');
    assert.equal(opencodeEnv.CLAUDECODE, undefined, 'INV2: OpencodeRunner must strip CLAUDECODE');

    const claudeArgv = registry.createRunner('claude-code', {}).buildArgv({
      role: 'implement',
      model: 'claude-sonnet-4-5',
      promptText: 'do work'
    });
    assert.ok(!claudeArgv.argv.includes('--dangerously-skip-permissions'),
      `INV2: ClaudeRunner must never emit --dangerously-skip-permissions: ${JSON.stringify(claudeArgv.argv)}`);
    assert.ok(!claudeArgv.argv.includes('--effort'),
      `INV2: ClaudeRunner must omit --effort unless explicitly configured: ${JSON.stringify(claudeArgv.argv)}`);
    assert.ok(claudeArgv.argv.includes('--permission-prompts') && claudeArgv.argv.includes('none'),
      `INV2: ClaudeRunner must emit --permission-prompts none: ${JSON.stringify(claudeArgv.argv)}`);
  });

  await t.test('AC3 regression: antigravity formatDispatch emits --effort none when model is omitted or current', () => {
    const omitted = harnessAdapters.formatDispatch('antigravity', {
      role: 'implement',
      effort: 'none',
      promptContent: 'do work'
    });
    assert.equal(
      omitted.command,
      'agy -p "do work" --disable-slash-commands --mode accept-edits --effort none',
      `AC3: omitted model with effort none must be byte-identical, got: ${omitted.command}`
    );
    const current = harnessAdapters.formatDispatch('antigravity', {
      role: 'implement',
      model: 'current',
      effort: 'none',
      promptContent: 'do work'
    });
    assert.equal(
      current.command,
      'agy -p "do work" --disable-slash-commands --mode accept-edits --effort none',
      `AC3: model=current with effort none must be byte-identical, got: ${current.command}`
    );
    const timed = harnessAdapters.formatDispatch('antigravity', {
      role: 'implement',
      effort: 'none',
      promptContent: 'do work'
    }, { timeoutMs: 5000 });
    assert.equal(
      timed.command,
      'agy -p "do work" --disable-slash-commands --mode accept-edits --effort none --print-timeout 5s',
      `AC3: --effort none must precede --print-timeout 5s, got: ${timed.command}`
    );
    const { registry } = loadRunnerModules();
    const agyRes = registry.createRunner('antigravity', {}).buildArgv({
      role: 'implement', effort: 'none', promptText: 'do work', timeoutMs: 5000
    });
    assert.deepEqual(agyRes.argv, ['-p', 'do work', '--disable-slash-commands', '--mode', 'accept-edits', '--effort', 'none', '--print-timeout', '5s']);
    const museRes = registry.createRunner('muse', {}).buildArgv({
      role: 'implement', effort: 'default', promptText: 'do work'
    });
    assert.deepEqual(museRes.argv, ['exec', '--reasoning-effort', 'default', 'do work']);
  });

  await t.test('AC3 / INV3 / INV4: OpencodeRunner toggles --auto via nonInteractive and buildArgv keeps raw unquoted argv while formatShellCommand escapes', () => {
    const { registry } = loadRunnerModules();
    const rawPrompt = 'say "hello" $HOME `id`';
    const opencode = registry.createRunner('opencode', {});

    const cliRes = opencode.buildArgv({
      role: 'implement',
      model: 'opencode-go/beam-contributor',
      effort: 'high',
      promptText: rawPrompt,
      nonInteractive: true
    });
    assert.equal(cliRes.binary, 'opencode');
    assert.deepEqual(cliRes.argv, ['run', '--auto', '-m', 'opencode-go/beam-contributor#high', rawPrompt],
      'INV3/INV4: nonInteractive=true must include --auto and raw unquoted promptText');

    const shellArgvRes = opencode.buildArgv({
      role: 'implement',
      model: 'opencode-go/beam-contributor',
      effort: 'high',
      promptText: rawPrompt,
      nonInteractive: false
    });
    assert.deepEqual(shellArgvRes.argv, ['run', '-m', 'opencode-go/beam-contributor#high', rawPrompt],
      'INV3/INV4: nonInteractive=false must omit --auto and keep raw unquoted promptText');

    const shellCmd = opencode.formatShellCommand({
      role: 'implement',
      model: 'opencode-go/beam-contributor',
      effort: 'high',
      promptText: rawPrompt,
      nonInteractive: false
    });
    assert.equal(
      shellCmd,
      'opencode run -m opencode-go/beam-contributor#high "say \\"hello\\" \\$HOME \\`id\\`"',
      'INV4: formatShellCommand must apply double-quoted shell escaping only for the shell string'
    );

    const rawPatchPath = '/tmp/sdw "patch" dir/override.yaml';
    const dshRes = registry.createRunner('dsh', {}).buildArgv({
      role: 'judge',
      patchPath: rawPatchPath,
      promptText: rawPrompt
    });
    assert.ok(dshRes.argv.includes(rawPatchPath),
      `INV4: DshRunner.buildArgv must pass raw unquoted --patch path: ${JSON.stringify(dshRes.argv)}`);
    assert.ok(dshRes.argv.includes(rawPrompt),
      `INV4: DshRunner.buildArgv must pass raw unquoted promptText: ${JSON.stringify(dshRes.argv)}`);
  });

  await t.test('AC3: all eight registered agents match harness_adapters.cjs byte-for-byte for commands, host-native blocks, confirmation modalities, and session detection', () => {
    const { registry } = loadRunnerModules();
    const bareHome = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00573-parity-'));
    try {
      for (const id of EXPECTED_RUNNER_IDS) {
        const runner = registry.createRunner(id, {});
        const expectedConfirm = harnessAdapters.formatConfirmation(id, { question: 'Proceed?' });
        const actualConfirm = runner.formatConfirmation({ question: 'Proceed?' });
        assert.deepEqual(actualConfirm, expectedConfirm,
          `AC3: confirmation modality must match harness_adapters for "${id}"`);

        if (runner.descriptor.supportsCli) {
          const ctx = {
            role: 'judge',
            model: id === 'claude-code' ? 'claude-sonnet-4-5' : 'test-model',
            effort: 'medium',
            promptContent: 'do work',
            promptText: 'do work',
            nonInteractive: false
          };
          const legacyDispatch = harnessAdapters.formatDispatch(id, ctx, { effort: 'medium' });
          const runnerCmd = runner.formatShellCommand(ctx, { effort: 'medium' });
          assert.equal(runnerCmd, legacyDispatch.command,
            `AC3: formatShellCommand must match formatDispatch byte-for-byte for "${id}"`);
        } else {
          assert.equal(runner.descriptor.binary, null,
            `AC3: instruction-only runner "${id}" must have binary: null`);
        }
      }

      const detectionCases = [
        { env: { HOME: bareHome, ANTIGRAVITY_CONVERSATION_ID: 'agy-1' }, expected: 'antigravity' },
        { env: { HOME: bareHome, DSH_USER_AGENT_SUFFIX: 'dsh-profile/test' }, expected: 'dsh' },
        { env: { HOME: bareHome, CLAUDECODE: '1' }, expected: 'claude-code' },
        { env: { HOME: bareHome, CURSOR_SDK_SESSION_ID: 'csdk-1' }, expected: 'cursor-sdk' },
        { env: { HOME: bareHome, CURSOR_PROJECT_DIR: '/proj' }, expected: 'cursor' },
        { env: { HOME: bareHome, OPENCODE_SESSION_ID: 'oc-1' }, expected: 'opencode' },
        { env: { HOME: bareHome, MUSE_SESSION_ID: 'muse-1' }, expected: 'muse' },
        { env: { HOME: bareHome }, expected: 'generic' }
      ];
      for (const tc of detectionCases) {
        assert.equal(
          registry.detectSessionHarness(tc.env, { homedir: bareHome }),
          harnessAdapters.detectHarness(tc.env, { homedir: bareHome }),
          `AC3: registry.detectSessionHarness must agree with detectHarness for expected="${tc.expected}"`
        );
        assert.equal(
          registry.detectSessionHarness(tc.env, { homedir: bareHome }),
          tc.expected,
          `AC3: registry.detectSessionHarness must detect "${tc.expected}"`
        );
      }
    } finally {
      fs.rmSync(bareHome, { recursive: true, force: true });
    }
  });
});
});
