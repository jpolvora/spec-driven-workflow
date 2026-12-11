'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');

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

test('AC1: harness.adapter configuration defaults to auto and supports valid enum values', () => {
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

test('AC2: detectHarness detects active agent harness from environment variables', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');
  assert.equal(typeof harnessAdapters.detectHarness, 'function');

  // Antigravity detection via env vars
  assert.equal(harnessAdapters.detectHarness({ ANTIGRAVITY_APP: '1' }), 'antigravity');
  assert.equal(harnessAdapters.detectHarness({ AGY_SESSION_ID: 'session-123' }), 'antigravity');

  // Antigravity detection via filesystem marker ~/.gemini/antigravity
  const fakeHome = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-fake-home-'));
  fs.mkdirSync(path.join(fakeHome, '.gemini', 'antigravity'), { recursive: true });
  assert.equal(harnessAdapters.detectHarness({ HOME: fakeHome }), 'antigravity');
  assert.equal(harnessAdapters.detectHarness({}, { homedir: fakeHome }), 'antigravity');

  // Claude Code detection
  assert.equal(harnessAdapters.detectHarness({ CLAUDE_CODE: '1' }), 'claude-code');
  assert.equal(harnessAdapters.detectHarness({ CLAUDE_PROJECT_DIR: '/project' }), 'claude-code');

  // OpenCode detection
  assert.equal(harnessAdapters.detectHarness({ OPENCODE_API_KEY: 'test-key' }), 'opencode');
  assert.equal(harnessAdapters.detectHarness({ OPENCODE_RUN: '1' }), 'opencode');

  // Cursor detection
  assert.equal(harnessAdapters.detectHarness({ CURSOR_PROJECT_DIR: '/project' }), 'cursor');

  // Generic fallback when no env markers match
  assert.equal(harnessAdapters.detectHarness({}), 'generic');
  assert.equal(harnessAdapters.detectHarness({ SOME_OTHER_VAR: 'value' }), 'generic');
});

test('AC3 (updated for 00091 AC10): Antigravity dispatch emits agy -p CLI command with model and effort flags', () => {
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

test('AC4 (extended for 00091 AC10): OpenCode dispatch emits opencode CLI command with designated model flags and --variant effort', () => {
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
  assert.ok(dispatch.command.includes('-m opencode/deepseek-v4.1-flash-free') || dispatch.command.includes('--model opencode/deepseek-v4.1-flash-free'),
    `Command should specify model: ${dispatch.command}`);
  assert.ok(dispatch.command.includes('--variant medium'),
    `Command should carry the resolved effort as --variant: ${dispatch.command}`);
  assert.equal(dispatch.model, 'opencode/deepseek-v4.1-flash-free', 'Envelope must record the resolved model');
  assert.equal(dispatch.effort, 'medium', 'Envelope must record the resolved effort');
});

test('AC5 (updated for 00091 AC11): Claude Code dispatch emits claude -p CLI command with model flag', () => {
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

test('AC6: Configurable subagent model and effort defaults under harness.subagent in .sdw/config.json', () => {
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

test('AC7 (updated for 00091 AC10): Specification frontmatter model and effort override harness config defaults', () => {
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

test('AC8: Unrecognized harness adapter logs actionable warning and falls back to generic', () => {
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

test('AC8b: formatDispatch falls back to config.harness.subagent defaults when taskContext lacks overrides', () => {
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

test('AC9: User confirmation modality selects based on active harness adapter', () => {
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

test('AC10: Harness configuration properties registered in .sdw/config.schema.json with validation rules', () => {
  const schemaPath = path.join(__dirname, '..', '.sdw', 'config.schema.json');
  assert.ok(fs.existsSync(schemaPath), 'config.schema.json must exist');
  const schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));

  assert.ok(schema.properties.harness, 'Schema must define harness property');
  assert.ok(schema.properties.harness.properties.adapter, 'Schema must define harness.adapter');
  const expectedAdapters = ['auto', 'antigravity', 'claude-code', 'opencode', 'cursor', 'generic', 'dsh'];
  const schemaEnum = schema.properties.harness.properties.adapter.enum;
  assert.equal(schemaEnum.length, expectedAdapters.length, 'Schema adapter enum must list exactly the known adapters');
  for (const adapter of expectedAdapters) {
    assert.ok(schemaEnum.includes(adapter), `Schema adapter enum must include "${adapter}"`);
  }
  assert.ok(schema.properties.harness.properties.subagent, 'Schema must define harness.subagent');

  // Also verify sdw_config.DEFAULT_SCHEMA has harness property
  assert.ok(sdwConfig.DEFAULT_SCHEMA.properties.harness, 'DEFAULT_SCHEMA must define harness property');
  const defaultEnum = sdwConfig.DEFAULT_SCHEMA.properties.harness.properties.adapter.enum;
  assert.equal(defaultEnum.length, expectedAdapters.length, 'DEFAULT_SCHEMA adapter enum must list exactly the known adapters');
  for (const adapter of expectedAdapters) {
    assert.ok(defaultEnum.includes(adapter), `DEFAULT_SCHEMA adapter enum must include "${adapter}"`);
  }
});

test('AC11: Reference documentation defines harness adapter interface and dispatch protocol', () => {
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

test('AC12: Comprehensive automated unit test coverage for harness adapters', () => {
  assert.ok(harnessAdapters);
  assert.equal(typeof harnessAdapters.detectHarness, 'function');
  assert.equal(typeof harnessAdapters.formatDispatch, 'function');
  assert.equal(typeof harnessAdapters.formatConfirmation, 'function');
  assert.ok(Array.isArray(harnessAdapters.VALID_ADAPTERS));
});

test('AC13: sdw_run dispatchNextTask attaches harness dispatch envelope', () => {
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

test('00091 AC1: sdw-config validation accepts adapter "dsh" and both schema copies list it', () => {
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

test('00091 AC2: auto detection returns dsh for DSH_USER_AGENT_SUFFIX with dsh-profile/ prefix', () => {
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

test('00091 AC3: no dsh detection without the dsh-profile/ prefix, and no ~/.dsh filesystem fallback', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');

  // Fake home carrying only an installation marker ~/.dsh (no session marker)
  const fakeHome = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-fake-dsh-home-'));
  fs.mkdirSync(path.join(fakeHome, '.dsh', 'profiles', 'headless'), { recursive: true });

  // Absent env marker: installation on disk must not detect dsh
  assert.equal(harnessAdapters.detectHarness({ HOME: fakeHome }), 'generic');
  assert.equal(harnessAdapters.detectHarness({}, { homedir: fakeHome }), 'generic');
  assert.equal(harnessAdapters.detectHarness({ HOME: fakeHome, DSH_HOME: path.join(fakeHome, '.dsh') }), 'generic');
  assert.notEqual(harnessAdapters.detectHarness({ HOME: fakeHome }), 'dsh');

  // Marker present but lacking the exact dsh-profile/ prefix must not detect dsh
  for (const suffix of ['', 'dsh-profile', 'prefix-dsh-profile/headless', 'other-profile/headless', 'DSH-PROFILE/headless']) {
    assert.equal(
      harnessAdapters.detectHarness({ DSH_USER_AGENT_SUFFIX: suffix, HOME: fakeHome }),
      'generic',
      `DSH_USER_AGENT_SUFFIX "${suffix}" must not detect dsh`);
  }

  // Non-string marker value lacks the prefix and must not detect or crash
  assert.equal(harnessAdapters.detectHarness({ DSH_USER_AGENT_SUFFIX: 123, HOME: fakeHome }), 'generic');
});

test('00091 AC4: dsh dispatch emits cli envelope starting with "dsh headless " carrying shared prompt text', () => {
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

test('00091 AC5: dsh envelope records resolved model and effort without passing model as a CLI flag token', () => {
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

test('00091 AC6: existing detection precedence unchanged, dsh inserted after antigravity, generic fallthrough, invalid adapter warns and falls back', () => {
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

  // Antigravity filesystem marker also wins over the dsh marker
  const agyHome = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-agy-home-'));
  fs.mkdirSync(path.join(agyHome, '.gemini', 'antigravity'), { recursive: true });
  assert.equal(harnessAdapters.detectHarness({ HOME: agyHome, ...dshEnv }), 'antigravity');
  assert.equal(harnessAdapters.detectHarness({ ...dshEnv }, { homedir: agyHome }), 'antigravity');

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
  assert.equal(harnessAdapters.detectHarness({ HOME: emptyHome, OPENCODE_RUN: '1', CURSOR_PROJECT_DIR: '/p' }), 'opencode');
  assert.equal(harnessAdapters.detectHarness({ HOME: emptyHome, OPENCODE_API_KEY: 'k', CURSOR_PROJECT_DIR: '/p' }), 'opencode');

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

test('00091 AC7: dsh confirmation modality resolves like generic (readline)', () => {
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

test('00091 AC8: absent harness defaults adapter to auto and scaffolded default config passes validation', () => {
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

test('00091 AC9: FEATURES.md enumerates dsh with its marker and the refreshed dispatch shapes', () => {
  const root = path.resolve(__dirname, '..');
  const featuresPath = path.join(root, 'FEATURES.md');
  assert.ok(fs.existsSync(featuresPath), 'FEATURES.md must exist');
  const features = fs.readFileSync(featuresPath, 'utf8');

  assert.ok(/\bdsh\b/.test(features), 'FEATURES.md must enumerate the dsh adapter');
  assert.ok(features.includes('DSH_USER_AGENT_SUFFIX'),
    'FEATURES.md must name the DSH_USER_AGENT_SUFFIX detection marker');
  assert.ok(features.includes('dsh headless'),
    'FEATURES.md must name the dsh headless dispatch shape');
  assert.ok(features.includes('opencode run --variant'),
    'FEATURES.md must name the refreshed opencode dispatch shape');
  assert.ok(features.includes('claude -p'),
    'FEATURES.md must name the refreshed claude-code dispatch shape');
  assert.ok(features.includes('agent -p --trust --force'),
    'FEATURES.md must name the refreshed cursor dispatch shape');
  assert.ok(features.includes('agy -p --effort'),
    'FEATURES.md must name the refreshed antigravity dispatch shape');
});

test('00091 AC10: opencode --variant and antigravity agy -p --effort refresh, with current/absent model omission', () => {
  assert.ok(harnessAdapters, 'harness_adapters module must be available');

  // opencode: model "current" omits -m, resolved valid effort rides --variant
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
  assert.ok(ocCurrent.command.includes('--variant medium'),
    `Resolved valid effort must ride --variant: ${ocCurrent.command}`);

  // opencode: absent model resolves to current and likewise omits -m
  const ocAbsent = harnessAdapters.formatDispatch('opencode', {
    taskId: 'task-2-test',
    role: 'implementation',
    promptContent: 'Run the marker task and report.',
    effort: 'high'
  }, { config: {} });
  assert.equal(ocAbsent.mode, 'cli');
  assert.ok(!/\s-m\s/.test(ocAbsent.command), `Absent model must omit the -m flag: ${ocAbsent.command}`);
  assert.ok(ocAbsent.command.includes('--variant high'),
    `Resolved valid effort must ride --variant: ${ocAbsent.command}`);

  // opencode: an invalid effort is omitted instead of riding --variant
  const ocInvalidEffort = harnessAdapters.formatDispatch('opencode', {
    taskId: 'task-2-test',
    role: 'implementation',
    promptContent: 'Run the marker task and report.',
    model: 'opencode/deepseek-v4.1-flash-free',
    effort: 'ultra'
  }, {});
  assert.ok(ocInvalidEffort.command.includes('-m opencode/deepseek-v4.1-flash-free'),
    `Concrete model must ride -m: ${ocInvalidEffort.command}`);
  assert.ok(!ocInvalidEffort.command.includes('--variant'),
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

test('00091 AC11: claude-code emits claude -p and cursor emits agent -p --trust --force, omitting --model for current', () => {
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

test('00091 AC12: every cli-mode adapter embeds the shared prompt instruction and shell-escapes embedded double quotes', () => {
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
