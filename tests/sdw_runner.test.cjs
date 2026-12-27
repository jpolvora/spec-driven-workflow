'use strict';

// Spec 00411: sdw_runner.cjs per-role CLI dispatcher — multi-agent dispatch,
// pre-flight fail-fast, timeout handling, and enableMultiAgent:false pass-through.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync, execSync } = require('child_process');

const runner = require('../skills/sdw-run/scripts/sdw_runner.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const scoreEvaluator = require('../skills/sdw-run/scripts/score_evaluator.cjs');
const implementationRunner = require('../skills/sdw-run/scripts/implementation_runner.cjs');
const reviewRunner = require('../skills/sdw-run/scripts/review_runner.cjs');
const batchCli = require('../skills/sdw-batch/scripts/sdw_batch.cjs');
const yolo = require('../skills/sdw-yolo/scripts/sdw_yolo.cjs');

const RUNNER_SCRIPT = path.join(__dirname, '..', 'skills', 'sdw-run', 'scripts', 'sdw_runner.cjs');
const BATCH_SCRIPT = path.join(__dirname, '..', 'skills', 'sdw-batch', 'scripts', 'sdw_batch.cjs');
const YOLO_SCRIPT = path.join(__dirname, '..', 'skills', 'sdw-yolo', 'scripts', 'sdw_yolo.cjs');

function tempDir(t, prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function writeFakeCli(dir, name, extra = '') {
  const file = path.join(dir, name);
  fs.writeFileSync(file, [
    '#!/bin/sh',
    'if [ "$1" = "--version" ]; then echo "fake ' + name + ' 1.0"; exit 0; fi',
    'echo "cwd=$(pwd)"',
    'echo "args=$@"',
    'echo "NODE_TEST_CONTEXT=${NODE_TEST_CONTEXT:-absent}"',
    'echo "SDW_SECRET_X=${SDW_SECRET_X:-absent}"',
    extra,
    ''
  ].join('\n'), { mode: 0o755 });
  return file;
}

function fakeEnv(paths, extra = {}) {
  const env = { ...process.env, PATH: paths.join(path.delimiter), ...extra };
  delete env.NODE_TEST_CONTEXT;
  return env;
}

function writePrompt(dir) {
  const prompt = path.join(dir, 'task.prompt.md');
  fs.writeFileSync(prompt, '# fake task prompt\n', 'utf8');
  return prompt;
}

test('AC1: dispatchEnvelope spawns fake opencode with cwd, model/effort, sanitized env', (t) => {
  const root = tempDir(t, 'sdw-runner-ac1-');
  const bin = path.join(root, 'bin');
  const worktree = path.join(root, 'worktree');
  fs.mkdirSync(bin, { recursive: true });
  fs.mkdirSync(worktree, { recursive: true });
  writeFakeCli(bin, 'opencode');
  const prompt = writePrompt(root);
  const result = runner.dispatchEnvelope({
    role: 'implement', agent: 'opencode', model: 'opencode-go/fake-model', effort: 'high',
    promptFile: prompt, cwd: worktree, root, timeoutMs: 10000,
    env: fakeEnv([bin], { NODE_TEST_CONTEXT: 'leaked', SDW_SECRET_X: 'shh' })
  });
  assert.equal(result.ok, true, result.stderr);
  assert.equal(result.exitCode, 0);
  assert.match(result.stdout, /run --auto -m opencode-go\/fake-model#high/);
  assert.doesNotMatch(result.stdout, /--variant/);
  assert.match(result.stdout, new RegExp(`cwd=${worktree.replace(/\//g, '\\/')}`));
  assert.match(result.stdout, /NODE_TEST_CONTEXT=absent/);
  assert.match(result.stdout, /SDW_SECRET_X=absent/);
  assert.match(result.stdout, /Read .*task\.prompt\.md and execute it exactly as written/);
});

test('00421 AC1/AC3: buildDispatchArgv for opencode passes --auto and -m model#effort, preserves existing variant, and omits #default', () => {
  assert.deepEqual(
    runner.buildDispatchArgv({ agent: 'opencode', role: 'implement', model: 'opencode-go/muse-ember-1.1', effort: 'max', promptText: 'P' }).argv,
    ['run', '--auto', '-m', 'opencode-go/muse-ember-1.1#max', 'P']
  );
  assert.deepEqual(
    runner.buildDispatchArgv({ agent: 'opencode', role: 'implement', model: 'opencode-go/muse-ember-1.1#high', effort: 'max', promptText: 'P' }).argv,
    ['run', '--auto', '-m', 'opencode-go/muse-ember-1.1#high', 'P']
  );
  assert.deepEqual(
    runner.buildDispatchArgv({ agent: 'opencode', role: 'implement', model: 'opencode-go/muse-ember-1.1', effort: 'default', promptText: 'P' }).argv,
    ['run', '--auto', '-m', 'opencode-go/muse-ember-1.1', 'P']
  );
});

test('AC1: dispatchEnvelope maps test role to fake agy with accept-edits mode', (t) => {
  const root = tempDir(t, 'sdw-runner-ac1-agy-');
  const bin = path.join(root, 'bin');
  fs.mkdirSync(bin, { recursive: true });
  writeFakeCli(bin, 'agy');
  const prompt = writePrompt(root);
  const result = runner.dispatchEnvelope({
    role: 'test', agent: 'antigravity', model: 'gemini-helium', effort: 'low',
    promptFile: prompt, cwd: root, root, timeoutMs: 10000, env: fakeEnv([bin])
  });
  assert.equal(result.ok, true, result.stderr);
  assert.match(result.stdout, /-p .* --disable-slash-commands --mode accept-edits --model gemini-helium --effort low/);
});

test('AC1: dispatch CLI exits 1 for unknown agent and missing prompt without spawning', (t) => {
  const root = tempDir(t, 'sdw-runner-ac1-bad-');
  const bin = path.join(root, 'bin');
  fs.mkdirSync(bin, { recursive: true });
  const marker = path.join(root, 'spawned.txt');
  writeFakeCli(bin, 'opencode', `echo spawned > "${marker}"`);
  const prompt = writePrompt(root);
  const env = fakeEnv([bin]);

  const unknown = spawnSync(process.execPath, [RUNNER_SCRIPT, 'dispatch', '--role', 'implement', '--agent', 'no-such-agent', '--prompt', prompt, '--cwd', root, '--json'], { cwd: root, encoding: 'utf8', env });
  assert.equal(unknown.status, 1);
  assert.match(unknown.stdout, /no-such-agent|no external CLI/);

  const missingPrompt = spawnSync(process.execPath, [RUNNER_SCRIPT, 'dispatch', '--role', 'implement', '--agent', 'opencode', '--prompt', path.join(root, 'nope.md'), '--cwd', root, '--json'], { cwd: root, encoding: 'utf8', env });
  assert.equal(missingPrompt.status, 1);
  assert.match(missingPrompt.stdout, /prompt file not found/);
  assert.equal(fs.existsSync(marker), false, 'no child process may spawn on validation failure');
});

test('AC1: dispatchEnvelope enforces timeout and reports structured failure', (t) => {
  const root = tempDir(t, 'sdw-runner-ac1-timeout-');
  const bin = path.join(root, 'bin');
  fs.mkdirSync(bin, { recursive: true });
  writeFakeCli(bin, 'opencode', 'sleep 3');
  const prompt = writePrompt(root);
  const result = runner.dispatchEnvelope({
    role: 'implement', agent: 'opencode', promptFile: prompt, cwd: root, root,
    timeoutMs: 150, env: fakeEnv([bin, '/usr/bin', '/bin'])
  });
  assert.equal(result.ok, false);
  assert.equal(result.timedOut, true);
  assert.equal(result.exitCode, 1);
});

test('AC3: runPreflight fails naming role and missing CLI; non-executable binary is unrunnable', (t) => {
  const root = tempDir(t, 'sdw-runner-ac3-');
  const emptyBin = path.join(root, 'bin');
  fs.mkdirSync(emptyBin, { recursive: true });
  const config = {
    enableMultiAgent: true,
    llmConfig: { test: { agent: 'antigravity', model: 'gemini-helium-low', effort: 'low' } }
  };
  const missing = runner.runPreflight({ config, root, roles: ['test'], env: fakeEnv([emptyBin]) });
  assert.equal(missing.ok, false);
  assert.equal(missing.failures.length, 1);
  assert.match(missing.failures[0].reason, /role "test"/);
  assert.match(missing.failures[0].reason, /"agy"/);

  const cli = spawnSync(process.execPath, [
    RUNNER_SCRIPT, 'preflight', '--roles', 'test', '--root', root, '--json'
  ], { cwd: root, encoding: 'utf8', env: fakeEnv([emptyBin]) });
  // Direct CLI reads config from disk; without one it is skipped, so write it.
  fs.mkdirSync(path.join(root, '.sdw'), { recursive: true });
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify(config), 'utf8');
  const cli2 = spawnSync(process.execPath, [
    RUNNER_SCRIPT, 'preflight', '--roles', 'test', '--root', root, '--json'
  ], { cwd: root, encoding: 'utf8', env: fakeEnv([emptyBin]) });
  assert.equal(cli2.status, 1);
  assert.match(cli2.stdout, /"role": "test"/);
  assert.match(cli2.stdout, /"agy"/);

  fs.writeFileSync(path.join(emptyBin, 'agy'), '#!/bin/sh\necho hi\n', { mode: 0o644 });
  const unrunnable = runner.runPreflight({ config, root, roles: ['test'], env: fakeEnv([emptyBin]) });
  assert.equal(unrunnable.ok, false, 'a non-executable shim must fail pre-flight');
});

test('AC3/AC4: runPreflight passes with fake CLIs for every required role', (t) => {
  const root = tempDir(t, 'sdw-runner-ac34-');
  const bin = path.join(root, 'bin');
  fs.mkdirSync(bin, { recursive: true });
  writeFakeCli(bin, 'opencode');
  writeFakeCli(bin, 'agy');
  const config = {
    enableMultiAgent: true,
    harness: { adapter: 'opencode' },
    llmConfig: {
      test: { agent: 'antigravity', model: 'gemini-helium-low', effort: 'low' },
      implement: { agent: 'opencode', model: 'opencode-go/x', effort: 'high' }
    }
  };
  const result = runner.runPreflight({ config, root, env: fakeEnv([bin]) });
  assert.equal(result.ok, true, JSON.stringify(result.failures));
  assert.equal(result.checked.length, 8);
  assert.deepEqual(result.checked.map(c => c.role), runner.LLM_ROLES);
});

test('AC2: enableMultiAgent false skips preflight and runner commands everywhere', (t) => {
  const root = tempDir(t, 'sdw-runner-ac2-');
  const config = { enableMultiAgent: false };
  const preflight = runner.runPreflight({ config, root, env: fakeEnv([root]) });
  assert.equal(preflight.ok, true);
  assert.equal(preflight.skipped, true);

  assert.equal(sdwRun.multiAgentPreflight(config, root, {}).skipped, true);
  assert.equal(sdwRun.multiAgentDispatchForRole({ config, targetRoot: root, role: 'implement', promptFile: 'x.md', cwd: root }), null);
  assert.equal(reviewRunner.buildReviewerRunnerCommand({ config, promptFile: 'x.md', cwd: root }), null);

  fs.mkdirSync(path.join(root, '.sdw'), { recursive: true });
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify(config), 'utf8');
  assert.equal(batchCli.multiAgentPreflightForBatch(root, {}).skipped, true);

  const plan = yolo.buildPlan({ prompt: 'fix typo' });
  assert.equal(plan.runnerCommand, undefined);
  assert.equal(plan.multiAgent, undefined);
});

test('AC4: sdw-run emits runner command with resolved (agent, model, effort) and cwd', (t) => {
  const root = tempDir(t, 'sdw-runner-ac4-');
  const worktree = path.join(root, 'wt-task-1');
  fs.mkdirSync(worktree, { recursive: true });
  const config = {
    enableMultiAgent: true,
    llmConfig: { implement: { agent: 'opencode', model: 'opencode-go/m', effort: 'high' } }
  };
  const multi = sdwRun.multiAgentDispatchForRole({
    config, targetRoot: root, role: 'implementation', promptFile: path.join(root, '.sdw/state/p.md'), cwd: worktree
  });
  assert.ok(multi);
  assert.equal(multi.agent, 'opencode');
  assert.equal(multi.model, 'opencode-go/m');
  assert.equal(multi.effort, 'high');
  assert.equal(multi.cwd, worktree.replace(/\\/g, '/'));
  assert.match(multi.command, /sdw_runner\.cjs" dispatch/);
  assert.match(multi.command, /--agent "opencode"/);
  assert.match(multi.command, /--cwd "/);
});

test('AC4: judge envelope and task prompt carry runner command when multi-agent enabled', (t) => {
  const root = tempDir(t, 'sdw-runner-ac4-judge-');
  const config = {
    enableMultiAgent: true,
    llmConfig: { judge: { agent: 'opencode', model: 'opencode-go/judge', effort: 'high' } }
  };
  const envelope = scoreEvaluator.buildJudgeEnvelope({
    slug: 'demo', runId: 'run-1', targetRoot: root, stateDir: path.join(root, '.sdw', 'state'),
    acs: [], judge: { model: 'opencode-go/judge', effort: 'high' }, config, llmConfig: config.llmConfig
  });
  assert.equal(envelope.agent, 'opencode');
  assert.match(envelope.runnerCommand, /sdw_runner\.cjs" dispatch/);
  assert.match(envelope.runnerCommand, /--role "judge"/);

  const stateDir = path.join(root, '.sdw', 'state');
  const rendered = implementationRunner.renderTaskPrompt({
    targetRoot: root, specSlug: 'demo', specPath: '.sdw/specs/demo.md', runId: 'run-1',
    stateDir, task: { id: 'task-1', title: 'T', role: 'implementation', coveredAcs: ['AC1'], targetFiles: ['app.cjs'] },
    specAcs: [{ id: 'AC1', text: 'shall work' }], config
  });
  const promptText = fs.readFileSync(rendered.promptFileAbs, 'utf8');
  assert.match(promptText, /Multi-Agent Dispatch/);
  assert.match(promptText, /sdw_runner\.cjs" dispatch/);

  const reviewerCommand = reviewRunner.buildReviewerRunnerCommand({
    config: { enableMultiAgent: true, llmConfig: { reviewer: { agent: 'agy', model: 'gemini-x', effort: 'low' } } },
    promptFile: path.join(root, 'review.md'), cwd: root
  });
  assert.match(reviewerCommand, /--role "reviewer"/);
});

test('AC4: sdw-yolo discloses implement runner command in plan with zero writes', (t) => {
  const root = tempDir(t, 'sdw-runner-ac4-yolo-');
  const before = fs.readdirSync(root);
  const res = spawnSync(process.execPath, [
    YOLO_SCRIPT, 'plan', 'fix typo', '--multi-agent', '--agent', 'opencode',
    '--model', 'opencode-go/x', '--effort', 'high', '--json'
  ], { cwd: root, encoding: 'utf8', env: fakeEnv([root]) });
  assert.equal(res.status, 0, res.stderr);
  const payload = JSON.parse(res.stdout);
  assert.equal(payload.confirmed, false);
  assert.equal(payload.writesPerformed, false);
  assert.equal(payload.multiAgent.agent, 'opencode');
  assert.match(payload.runnerCommand, /sdw_runner\.cjs" dispatch/);
  assert.match(payload.confirmationPrompt, /Multi-agent execution \(after confirmation\)/);
  assert.match(payload.confirmationPrompt, /agent=opencode model=opencode-go\/x effort=high/);
  assert.deepEqual(fs.readdirSync(root), before, 'plan must perform zero writes');
});

test('AC3: sdw-batch fails fast before creating any manifest when a role CLI is missing', (t) => {
  const root = tempDir(t, 'sdw-runner-ac3-batch-');
  const bin = path.join(root, 'bin');
  fs.mkdirSync(bin, { recursive: true });
  fs.mkdirSync(path.join(root, '.sdw', 'specs'), { recursive: true });
  fs.writeFileSync(path.join(root, '.sdw', 'specs', 'demo.md'), '# demo\n', 'utf8');
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
    enableMultiAgent: true,
    llmConfig: { test: { agent: 'antigravity', model: 'gemini-helium-low', effort: 'low' } }
  }), 'utf8');
  const res = spawnSync(process.execPath, [
    BATCH_SCRIPT, 'run', '.sdw/specs/demo.md', '--root', root, '--batch-id', 'preflight-test'
  ], { cwd: root, encoding: 'utf8', env: fakeEnv([bin]) });
  assert.equal(res.status, 1, res.stdout + res.stderr);
  assert.match(res.stderr, /agy/);
  const stateDir = path.join(root, '.sdw', 'state');
  const batchFiles = fs.existsSync(stateDir) ? fs.readdirSync(stateDir).filter(f => f.startsWith('batch-')) : [];
  assert.deepEqual(batchFiles, []);
});

const COMPLEX_SPEC = `---
slug: dispatch-demo
---
# Dispatch Demo

## Implementation Plan

## Acceptance Criteria
- AC1: The system shall record cli run state.
- AC2: The system shall persist state on disk.
- AC3: The system shall record git changes.
- AC4: The system shall report cli status.
- AC5: The system shall resume from state.
- AC6: The system shall finish the git workflow.
`;

function setupGitRepo(t) {
  const root = tempDir(t, 'sdw-runner-ac3-run-');
  fs.mkdirSync(path.join(root, '.sdw', 'specs'), { recursive: true });
  fs.writeFileSync(path.join(root, '.sdw', 'specs', 'dispatch-demo.md'), COMPLEX_SPEC, 'utf8');
  execSync('git init -q', { cwd: root, stdio: 'ignore' });
  fs.writeFileSync(path.join(root, 'app.cjs'), '// baseline\n', 'utf8');
  execSync('git add .sdw app.cjs', { cwd: root, stdio: 'ignore' });
  execSync('git commit -qm baseline', {
    cwd: root,
    stdio: 'ignore',
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: 'SDW Test',
      GIT_AUTHOR_EMAIL: 'test@example.com',
      GIT_COMMITTER_NAME: 'SDW Test',
      GIT_COMMITTER_EMAIL: 'test@example.com'
    }
  });
  return root;
}

test('AC3: sdw-run cmdRun fails fast before branch or state creation when role CLI missing', (t) => {
  const root = setupGitRepo(t);
  const bin = path.join(root, 'bin');
  fs.mkdirSync(bin, { recursive: true });
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
    enableMultiAgent: true,
    harness: { adapter: 'opencode' },
    llmConfig: { test: { agent: 'antigravity', model: 'gemini-helium-low', effort: 'low' } },
    implementation: { segregateTests: false }
  }, null, 2), 'utf8');
  const code = sdwRun.cmdRun({
    root, specPath: '.sdw/specs/dispatch-demo.md', skipReview: true, skipPr: true,
    env: fakeEnv([bin])
  });
  assert.equal(code, 1);
  const branches = execSync('git branch --list "feature/*"', { cwd: root, encoding: 'utf8' }).trim();
  assert.equal(branches, '', 'no feature branch may be created');
  const stateDir = path.join(root, '.sdw', 'state');
  const states = fs.existsSync(stateDir) ? fs.readdirSync(stateDir).filter(f => f.endsWith('.state.json')) : [];
  assert.deepEqual(states, [], 'no run state may be created');
});

test('AC4: sdw-run with fake CLIs pauses at dispatch and task-next emits runner command', (t) => {
  const root = setupGitRepo(t);
  const bin = path.join(root, 'bin');
  fs.mkdirSync(bin, { recursive: true });
  writeFakeCli(bin, 'opencode');
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
    enableMultiAgent: true,
    harness: { adapter: 'opencode' },
    llmConfig: { implement: { agent: 'opencode', model: 'opencode-go/m', effort: 'high' } },
    implementation: { segregateTests: false }
  }, null, 2), 'utf8');
  const env = fakeEnv([bin]);
  const lines = [];
  const originalLog = console.log;
  console.log = (...args) => lines.push(args.join(' '));
  let code;
  try {
    code = sdwRun.cmdRun({
      root, specPath: '.sdw/specs/dispatch-demo.md', skipReview: true, skipPr: true, env
    });
  } finally {
    console.log = originalLog;
  }
  assert.equal(code, 4, 'run should pause at Step 4 dispatch');
  const output = lines.join('\n');
  assert.match(output, /Multi-agent dispatch: node "[^"]*sdw_runner\.cjs" dispatch/);
  assert.match(output, /--role "implement"/);
  assert.match(output, /--agent "opencode"/);
  assert.match(output, /--cwd "/);
});

test('AC4: divergent per-role agent overrides the host harness in sdw-run dispatch', (t) => {
  const root = setupGitRepo(t);
  const bin = path.join(root, 'bin');
  fs.mkdirSync(bin, { recursive: true });
  writeFakeCli(bin, 'opencode');
  writeFakeCli(bin, 'agy');
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
    enableMultiAgent: true,
    harness: { adapter: 'opencode' },
    llmConfig: { implement: { agent: 'antigravity', model: 'gemini-helium-low', effort: 'low' } },
    implementation: { segregateTests: false }
  }, null, 2), 'utf8');
  const env = fakeEnv([bin]);
  const lines = [];
  const originalLog = console.log;
  console.log = (...args) => lines.push(args.join(' '));
  let code;
  try {
    code = sdwRun.cmdRun({
      root, specPath: '.sdw/specs/dispatch-demo.md', skipReview: true, skipPr: true, env
    });
  } finally {
    console.log = originalLog;
  }
  assert.equal(code, 4, 'run should pause at Step 4 dispatch');
  const output = lines.join('\n');
  assert.match(output, /Multi-agent dispatch: node "[^"]*sdw_runner\.cjs" dispatch/);
  assert.match(output, /--role "implement"/);
  assert.match(output, /--agent "antigravity"/, 'configured per-role agent must win over the host opencode harness');
});
