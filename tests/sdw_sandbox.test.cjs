'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync, execFileSync, spawnSync } = require('child_process');

const sandbox = require('../skills/sdw-run/scripts/sandbox.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const implementationRunner = require('../skills/sdw-run/scripts/implementation_runner.cjs');
const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
const scoreEvaluator = require('../skills/sdw-run/scripts/score_evaluator.cjs');
const reviewEvaluator = require('../skills/sdw-run/scripts/review_evaluator.cjs');
const evidenceValidator = require('../skills/sdw-run/scripts/evidence_validator.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const { canonicalSpec } = require('./fixtures/canonical_spec.cjs');

function createRepo(options = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-sandbox-'));
  execSync('git init -q', { cwd: dir });
  execSync('git config user.email test@example.com', { cwd: dir });
  execSync('git config user.name Test', { cwd: dir });
  fs.writeFileSync(path.join(dir, 'README.md'), '# fixture\n');
  fs.mkdirSync(path.join(dir, '.sdw', 'specs'), { recursive: true });
  if (options.spec !== false) {
    fs.writeFileSync(path.join(dir, '.sdw', 'specs', '00001-demo.md'), '# Specification — Demo\n');
  }
  execSync('git add -A', { cwd: dir });
  execSync('git commit -qm "init"', { cwd: dir });
  return dir;
}

function removeRepo(dir) {
  try {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  } catch (e) {}
}

test('00448 consolidated sdw_sandbox group 19 (8 cases)', async (parent) => {
await parent.test('AC6-AC8: sandbox creates a local clone on a throwaway branch without origin', () => {
  const dir = createRepo();
  try {
    const meta = sandbox.createSandbox({ sourceRoot: dir, runId: 'run-1', slug: 'demo' });
    assert.equal(meta.branch, 'sdw-sandbox/run-1');
    assert.equal(meta.root, '.sdw/sandbox/run-1/repo');
    assert.ok(fs.existsSync(meta.absoluteRoot), 'clone exists');
    assert.ok(fs.statSync(path.join(meta.absoluteRoot, '.git')).isDirectory(), 'clone has its own .git directory');
    assert.equal(execSync('git rev-parse --abbrev-ref HEAD', { cwd: meta.absoluteRoot, encoding: 'utf8' }).trim(), 'sdw-sandbox/run-1');
    assert.throws(() => execSync('git remote get-url origin', { cwd: meta.absoluteRoot, stdio: 'pipe' }), 'origin removed');
    assert.ok(fs.existsSync(path.join(meta.absoluteRoot, '.sdw', 'sandbox', '.sandbox-marker.json')), 'marker written');
    assert.ok(fs.existsSync(path.join(meta.absoluteRoot, '.git', 'shallow')), 'clone is shallow');
    assert.equal(execSync('git rev-list --count HEAD', { cwd: meta.absoluteRoot, encoding: 'utf8' }).trim(), '1', 'one commit in shallow clone');
    assert.equal(meta.clone.singleBranch, true);
    assert.equal(meta.clone.depth, 1);
    const stored = sandbox.readMetadata(dir, 'run-1');
    assert.equal(stored.branch, 'sdw-sandbox/run-1');
    assert.equal(stored.baseCommit.length >= 7, true);
  } finally {
    removeRepo(dir);
  }
});

await parent.test('AC34: only the source branch is cloned (single-branch)', () => {
  const dir = createRepo();
  try {
    const originalBranch = execSync('git rev-parse --abbrev-ref HEAD', { cwd: dir, encoding: 'utf8' }).trim();
    execSync('git switch -qc feature', { cwd: dir });
    fs.writeFileSync(path.join(dir, 'feature.txt'), 'feature\n');
    execSync('git add -A && git commit -qm "feature"', { cwd: dir });
    execSync(`git switch -q ${originalBranch}`, { cwd: dir });

    const meta = sandbox.createSandbox({ sourceRoot: dir, runId: 'run-single' });
    const branches = execFileSync('git', ['branch', '--format=%(refname:short)'], { cwd: meta.absoluteRoot, encoding: 'utf8' }).trim().split(/\r?\n/);
    assert.ok(!branches.includes('feature'), 'other branches are not cloned');
    assert.equal(meta.clone.sourceBranch, originalBranch);
    assert.equal(meta.clone.fallback, false);
  } finally {
    removeRepo(dir);
  }
});

await parent.test('AC35: detached HEAD is cloned at the exact commit', () => {
  const dir = createRepo();
  try {
    execSync('git checkout -q --detach', { cwd: dir });
    const sha = execSync('git rev-parse HEAD', { cwd: dir, encoding: 'utf8' }).trim();
    const meta = sandbox.createSandbox({ sourceRoot: dir, runId: 'run-detached' });
    assert.equal(execSync('git rev-parse HEAD', { cwd: meta.absoluteRoot, encoding: 'utf8' }).trim(), sha, 'clone head matches detached head');
    assert.equal(execSync('git rev-parse --abbrev-ref HEAD', { cwd: meta.absoluteRoot, encoding: 'utf8' }).trim(), meta.branch);
    assert.ok(fs.existsSync(path.join(meta.absoluteRoot, '.git', 'shallow')), 'detached clone is shallow');
  } finally {
    removeRepo(dir);
  }
});

await parent.test('AC36-AC38: sandboxDir config is token-resolved and honored everywhere', () => {
  const dir = createRepo();
  const unique = `sdw-sbx-${process.pid}-${Date.now()}`;
  const expectedRoot = path.join(os.tmpdir(), unique);
  try {
    fs.mkdirSync(path.join(dir, '.sdw'), { recursive: true });
    fs.writeFileSync(path.join(dir, '.sdw', 'config.json'), JSON.stringify({
      specsDir: '{projectRoot}/.sdw/specs',
      sandboxDir: `{temp}/${unique}`
    }, null, 2));

    const config = sdwConfig.loadConfig(dir);
    assert.equal(sandbox.normalizePath(config.sandboxDir), sandbox.normalizePath(expectedRoot), '{temp} token resolved');
    assert.equal(
      sandbox.normalizePath(sdwConfig.resolveSandboxPath(dir, `{temp}/${unique}`)),
      sandbox.normalizePath(expectedRoot),
      'resolver expands {temp}'
    );

    const meta = sandbox.createSandbox({ sourceRoot: dir, runId: 'run-custom', sandboxDir: config.sandboxDir });
    assert.equal(sandbox.normalizePath(meta.absoluteRoot), sandbox.normalizePath(path.join(expectedRoot, 'run-custom', 'repo')));
    assert.equal(sandbox.normalizePath(meta.sandboxDir), sandbox.normalizePath(expectedRoot));
    assert.ok(fs.existsSync(meta.absoluteRoot), 'clone created under the configured root');

    const listed = sandbox.listSandboxes(dir, config.sandboxDir);
    assert.equal(listed.length, 1);
    assert.equal(listed[0].runId, 'run-custom');

    const report = sandbox.writeReport(dir, 'run-custom', config.sandboxDir);
    assert.ok(fs.existsSync(report.reportPath), 'report written under the configured root');

    sandbox.cleanSandbox(dir, 'run-custom', config.sandboxDir);
    assert.equal(fs.existsSync(meta.absoluteRoot), false, 'clone removed from the configured root');
    assert.ok(fs.existsSync(report.reportPath), 'report kept under the configured root');
  } finally {
    removeRepo(dir);
    removeRepo(expectedRoot);
  }
});

await parent.test('AC39: a custom sandboxDir inside the project root is rejected', () => {
  const dir = createRepo();
  try {
    const inside = path.join(dir, 'build', 'sbx');
    assert.throws(() => sdwConfig.resolveSandboxPath(dir, '{projectRoot}/build/sbx'), /outside the project root/);
    assert.throws(() => sdwConfig.resolveSandboxPath(dir, '{projectRoot}'), /outside the project root/);
    assert.throws(() => sandbox.createSandbox({ sourceRoot: dir, runId: 'run-inside', sandboxDir: inside }), /outside the project root/);
    assert.equal(fs.existsSync(path.join(dir, 'build')), false, 'no in-project sandbox tree created');
    assert.equal(
      sandbox.normalizePath(sdwConfig.resolveSandboxPath(dir, undefined)),
      sandbox.normalizePath(path.join(dir, '.sdw', 'sandbox')),
      'default location stays inside the project'
    );
  } finally {
    removeRepo(dir);
  }
});

await parent.test('AC40: an existing sandbox target halts creation with the cleanup command', () => {
  const dir = createRepo();
  try {
    sandbox.createSandbox({ sourceRoot: dir, runId: 'run-dup' });
    assert.throws(
      () => sandbox.createSandbox({ sourceRoot: dir, runId: 'run-dup' }),
      (err) => /already exists/.test(err.message) && /sandbox clean --run-id run-dup/.test(err.message)
    );
  } finally {
    removeRepo(dir);
  }
});

await parent.test('AC41: clean removes an orphaned sandbox directory without metadata', () => {
  const dir = createRepo();
  try {
    const orphan = sandbox.getSandboxDir(dir, 'run-orphan');
    fs.mkdirSync(path.join(orphan, 'repo'), { recursive: true });
    fs.writeFileSync(path.join(orphan, 'repo', 'leftover.txt'), 'x');
    const result = sandbox.cleanSandbox(dir, 'run-orphan');
    assert.equal(result.orphan, true);
    assert.equal(fs.existsSync(orphan), false, 'orphan directory removed');
  } finally {
    removeRepo(dir);
  }
});

await parent.test('AC9: dirty source is warned and recorded in metadata', () => {
  const dir = createRepo();
  try {
    fs.writeFileSync(path.join(dir, 'dirty.txt'), 'uncommitted');
    const meta = sandbox.createSandbox({ sourceRoot: dir, runId: 'run-dirty' });
    assert.equal(meta.baselineDirty, true);
    assert.equal(sandbox.readMetadata(dir, 'run-dirty').baselineDirty, true);
  } finally {
    removeRepo(dir);
  }
});
});

test('00448 consolidated sdw_sandbox group 18 (8 cases)', async (parent) => {
await parent.test('AC33: an uncommitted specification is copied into the clone', () => {
  const dir = createRepo();
  try {
    fs.writeFileSync(path.join(dir, '.sdw', 'specs', '00002-untracked.md'), '# Specification — Untracked\n');
    const meta = sandbox.createSandbox({ sourceRoot: dir, runId: 'run-spec', specPath: '.sdw/specs/00002-untracked.md' });
    assert.equal(meta.specCopied, true);
    assert.ok(fs.existsSync(path.join(meta.absoluteRoot, '.sdw', 'specs', '00002-untracked.md')), 'spec copied into clone');
  } finally {
    removeRepo(dir);
  }
});

await parent.test('AC15: node_modules is linked into the clone when present', () => {
  const dir = createRepo();
  try {
    fs.mkdirSync(path.join(dir, 'node_modules', 'pkg'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'node_modules', 'pkg', 'index.js'), 'module.exports = 1;\n');
    const meta = sandbox.createSandbox({ sourceRoot: dir, runId: 'run-modules' });
    assert.equal(meta.nodeModulesLinked, true);
    assert.ok(fs.existsSync(path.join(meta.absoluteRoot, 'node_modules', 'pkg', 'index.js')), 'linked module readable');
  } finally {
    removeRepo(dir);
  }
});

await parent.test('AC10: nested sandbox execution is rejected', () => {
  const dir = createRepo();
  try {
    const meta = sandbox.createSandbox({ sourceRoot: dir, runId: 'run-nested' });
    assert.throws(() => sandbox.createSandbox({ sourceRoot: meta.absoluteRoot, runId: 'run-nested-2' }), /Nested sandbox/);
  } finally {
    removeRepo(dir);
  }
});

await parent.test('AC5: sandbox requires a git repository', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-sandbox-nogit-'));
  try {
    assert.throws(() => sandbox.createSandbox({ sourceRoot: dir, runId: 'run-nogit' }), /requires a git repository/);
  } finally {
    removeRepo(dir);
  }
});

await parent.test('AC19-AC20: report captures steps, tasks, errors, and git facts', () => {
  const dir = createRepo();
  try {
    const meta = sandbox.createSandbox({ sourceRoot: dir, runId: 'run-report' });
    const stateDir = path.join(meta.absoluteRoot, '.sdw', 'state');
    fs.mkdirSync(stateDir, { recursive: true });
    fs.writeFileSync(path.join(stateDir, 'run-report.state.json'), JSON.stringify({
      runId: 'run-report',
      status: 'paused',
      totalSteps: 8,
      steps: {
        1: { name: 'derivation', status: 'completed', startedAt: 'a', completedAt: 'b', artifact: 'step-1.md' },
        4: {
          name: 'implementation',
          status: 'awaiting_implementation',
          tasks: { 'task-1': { title: 'Core', status: 'dispatched', acIds: ['AC1'], filesChanged: ['a.js'] } },
          gates: { tests: { status: 'pending' } }
        }
      },
      errors: [{ step: 3, error: 'dag exploded' }]
    }, null, 2));
    fs.writeFileSync(path.join(meta.absoluteRoot, 'a.js'), 'console.log(1);\n');
    execSync('git add -A', { cwd: meta.absoluteRoot });
    execSync('git commit -qm "delivery"', { cwd: meta.absoluteRoot });

    const result = sandbox.writeReport(dir, 'run-report');
    const report = fs.readFileSync(result.reportPath, 'utf8');
    assert.match(report, /Sandbox Run Report — run-report/);
    assert.match(report, /## Steps/);
    assert.match(report, /derivation \| completed/);
    assert.match(report, /## Tasks/);
    assert.match(report, /task-1 \| Core \| dispatched/);
    assert.match(report, /dag exploded/);
    assert.match(report, /delivery/);
    assert.match(report, /sandbox clean --run-id run-report/);
  } finally {
    removeRepo(dir);
  }
});

await parent.test('AC21-AC24: list, clean, and unknown ids', () => {
  const dir = createRepo();
  try {
    const meta = sandbox.createSandbox({ sourceRoot: dir, runId: 'run-clean' });
    assert.equal(sandbox.listSandboxes(dir).length, 1);
    assert.equal(sandbox.listSandboxes(dir)[0].runId, 'run-clean');

    const cleaned = sandbox.cleanSandbox(dir, 'run-clean');
    assert.equal(cleaned.status, 'cleaned');
    assert.equal(fs.existsSync(meta.absoluteRoot), false, 'clone removed');
    assert.ok(fs.existsSync(sandbox.getReportPath(dir, 'run-clean')), 'report kept');
    assert.throws(() => sandbox.cleanSandbox(dir, 'missing'), /Unknown sandbox run id/);
    assert.throws(() => sandbox.writeReport(dir, 'missing'), /Unknown sandbox run id/);
  } finally {
    removeRepo(dir);
  }
});

await parent.test('AC4/AC32: conflicting --dry-run/--sandbox and --sandbox/--push are rejected', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-conflict-'));
  try {
    const dry = sdwRun.cmdRun({ subcommand: 'run', specPath: 'x.md', root: dir, dryRun: true, sandbox: true });
    assert.equal(dry, 1);
    const push = sdwRun.cmdRun({ subcommand: 'run', specPath: 'x.md', root: dir, sandbox: true, push: true });
    assert.equal(push, 1);
    assert.equal(fs.existsSync(path.join(dir, '.sdw', 'sandbox')), false, 'no sandbox created on conflict');
  } finally {
    removeRepo(dir);
  }
});

await parent.test('AC1-AC3: plan-only dry run prints the plan and returns 0', (t) => {
  const root = path.resolve(__dirname, '..');
  const spec = path.join(os.tmpdir(), `sdw-plan-only-${process.pid}-${Date.now()}.md`);
  fs.writeFileSync(spec, canonicalSpec({ slug: '00029-plan-only-fixture', title: 'Plan-only fixture' }), 'utf8');
  t.after(() => fs.rmSync(spec, { force: true }));
  const code = sdwRun.printRunDryRunPlan({
    targetRoot: root,
    resolvedSpec: spec,
    specSlug: '00029-plan-only-fixture',
    config: { scoreMin: 8, pushDelivery: true, scmProvider: 'github' },
    options: {}
  });
  assert.equal(code, 0);
});
});

test('00448 consolidated sdw_sandbox group 17 (5 cases)', async (parent) => {
await parent.test('00106 AC2/AC3: dry-run settings and loadProjectConfig resolve absent scoreMin to exactly 9 and preserve explicit values', (t) => {
  const root = path.resolve(__dirname, '..');
  const spec = path.join(os.tmpdir(), `sdw-scorecfg-spec-${process.pid}-${Date.now()}.md`);
  fs.writeFileSync(spec, canonicalSpec({ slug: '00029-plan-only-fixture', title: 'Plan-only fixture' }), 'utf8');
  t.after(() => fs.rmSync(spec, { force: true }));
  const runPlan = (config) => {
    const lines = [];
    const originalLog = console.log;
    console.log = (...args) => lines.push(args.join(' '));
    try {
      const code = sdwRun.printRunDryRunPlan({
        targetRoot: root,
        resolvedSpec: spec,
        specSlug: '00029-plan-only-fixture',
        config,
        options: { json: true }
      });
      assert.equal(code, 0, 'dry-run plan succeeds');
    } finally {
      console.log = originalLog;
    }
    return JSON.parse(lines.join('\n'));
  };
  assert.equal(runPlan({}).settings.scoreMin, 9, 'absent scoreMin resolves to exactly 9 in dry-run settings');
  assert.equal(runPlan({ scoreMin: 8 }).settings.scoreMin, 8, 'explicit scoreMin 8 is preserved in dry-run settings');

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-scorecfg-'));
  try {
    const sdwDir = path.join(dir, '.sdw');
    fs.mkdirSync(sdwDir, { recursive: true });
    const cfgPath = path.join(sdwDir, 'config.json');
    const write = (cfg) => fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2), 'utf8');

    write({ specsDir: '{projectRoot}/.sdw/specs' });
    assert.equal(sdwRun.loadProjectConfig(dir, {}).scoreMin, 9, 'loadProjectConfig resolves an absent scoreMin to exactly 9');
    write({ specsDir: '{projectRoot}/.sdw/specs', scoreMin: 8 });
    assert.equal(sdwRun.loadProjectConfig(dir, {}).scoreMin, 8, 'loadProjectConfig preserves an explicit scoreMin 8');
    write({ specsDir: '{projectRoot}/.sdw/specs', scoreMin: 4 });
    assert.equal(sdwRun.loadProjectConfig(dir, {}).scoreMin, 4, 'loadProjectConfig preserves an explicit scoreMin 4');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

await parent.test('AC42: dry run fails closed when the validator cannot run', () => {
  const root = path.resolve(__dirname, '..');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-plan-'));
  try {
    const missing = path.join(dir, 'missing-spec.md');
    const code = sdwRun.printRunDryRunPlan({
      targetRoot: root,
      resolvedSpec: missing,
      specSlug: 'missing',
      config: {},
      options: {}
    });
    assert.equal(code, 1);
  } finally {
    removeRepo(dir);
  }
});

await parent.test('AC43: sandbox report suggests fixes for failed runs', () => {
  const completed = sandbox.suggestSandboxFixes({ status: 'completed', errors: [], steps: {} });
  assert.deepEqual(completed, []);
  const failed = sandbox.suggestSandboxFixes({
    status: 'failed',
    errors: [{ step: 4, error: 'Evidence validation failed for task-1' }],
    steps: { 4: { status: 'failed' } }
  });
  assert.ok(failed.some(line => line.includes('evidence contract')));
});

await parent.test('AC44: any config load inside a sandbox clone inherits isolation', () => {
  const dir = createRepo();
  try {
    const meta = sandbox.createSandbox({ sourceRoot: dir, runId: 'run-iso' });
    fs.mkdirSync(path.join(meta.absoluteRoot, '.sdw'), { recursive: true });
    fs.writeFileSync(path.join(meta.absoluteRoot, '.sdw', 'config.json'), JSON.stringify({
      specsDir: '{projectRoot}/.sdw/specs',
      pushDelivery: true,
      scmProvider: 'github',
      scmCodeReviewEnabled: true,
      useWorktrees: true,
      useFeatureBranches: true
    }, null, 2));

    const options = {};
    const config = sdwRun.loadProjectConfig(meta.absoluteRoot, options);
    assert.equal(config.pushDelivery, false, 'push forced off');
    assert.equal(config.scmProvider, 'none', 'SCM forced off');
    assert.equal(config.scmCodeReviewEnabled, false);
    assert.equal(config.useWorktrees, false);
    assert.equal(config.useFeatureBranches, false);
    assert.equal(options.push, false);
    assert.ok(options._sandbox && options._sandbox.runId === 'run-iso', 'sandbox marker applied to options');
    assert.equal(options._effectiveRoot, meta.absoluteRoot);
  } finally {
    removeRepo(dir);
  }
});

await parent.test('AC16: sandbox prompts carry absolute working directory and evidence path', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-prompt-'));
  try {
    const rendered = implementationRunner.renderTaskPrompt({
      targetRoot: dir,
      specSlug: 'demo',
      runId: 'run-prompt',
      task: { id: 'task-1', title: 'Core', coveredAcs: ['AC1'] },
      specAcs: [{ id: 'AC1', text: 'The system shall work.' }],
      absolutePaths: true
    });
    const prompt = fs.readFileSync(rendered.promptFileAbs, 'utf8');
    assert.ok(prompt.includes(`**Working Directory:** \`${sandbox.normalizePath(dir)}\``), 'absolute working directory');
    assert.ok(prompt.includes(`--evidence "${sandbox.normalizePath(rendered.evidenceFileAbs)}"`), 'quoted absolute evidence');
    assert.ok(prompt.includes(`--root "${sandbox.normalizePath(dir)}"`), 'root flag present');

    const relative = implementationRunner.renderTaskPrompt({
      targetRoot: dir,
      specSlug: 'demo',
      runId: 'run-prompt-rel',
      task: { id: 'task-2', title: 'Core', coveredAcs: ['AC1'] },
      specAcs: [{ id: 'AC1', text: 'The system shall work.' }]
    });
    const relPrompt = fs.readFileSync(relative.promptFileAbs, 'utf8');
    assert.ok(relPrompt.includes('**Working Directory:** `.`'), 'relative mode unchanged');
    assert.ok(!relPrompt.includes('--root "'), 'no root flag outside sandbox');
  } finally {
    removeRepo(dir);
  }
});
});

// --- Spec 00093: sandbox promote (AC1-AC10, test-authoring / TDD red) ---

const SDW_RUN_CLI = path.resolve(__dirname, '..', 'skills', 'sdw-run', 'scripts', 'sdw_run.cjs');
const PROMOTE_SLUG = '00001-demo';
const PROMOTE_FEATURE_BRANCH = `feature/${PROMOTE_SLUG}`;
let promoteFixtureCounter = 0;

function gitOut(cwd, args) {
  return execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
}

function branchExists(dir, branch) {
  const proc = spawnSync('git', ['rev-parse', '--verify', `refs/heads/${branch}`], { cwd: dir, encoding: 'utf8' });
  return proc.status === 0;
}

function runPromote(dir, runId, extraArgs = []) {
  const proc = spawnSync(process.execPath, [SDW_RUN_CLI, 'sandbox', 'promote', '--run-id', runId, '--root', dir, ...extraArgs], {
    cwd: dir,
    encoding: 'utf8'
  });
  const stdout = proc.stdout || '';
  const stderr = proc.stderr || '';
  return { status: proc.status, stdout, stderr, output: `${stdout}\n${stderr}` };
}

function eligiblePromoteState(runId) {
  return {
    runId,
    status: 'completed',
    totalSteps: 8,
    score: 9,
    scoreThreshold: 8,
    steps: {
      4: {
        name: 'implementation',
        status: 'completed',
        tasks: {
          'task-1': { title: 'Core', status: 'completed', acIds: ['AC1'], filesChanged: ['feature.txt'] }
        },
        gates: { tests: { status: 'passed' } }
      },
      7: {
        name: 'code_review',
        status: 'completed',
        output: { blockingCount: 0, passed: true }
      }
    }
  };
}

function createPromoteFixture(options = {}) {
  const dir = createRepo();
  const unique = `sdw-promote-${process.pid}-${++promoteFixtureCounter}-${Date.now()}`;
  const sandboxRoot = path.join(os.tmpdir(), unique);
  const runId = options.runId || 'run-promote';
  try {
    const config = {
      specsDir: '{projectRoot}/.sdw/specs',
      sandboxDir: `{temp}/${unique}`,
      scoreMin: 8,
      branching: { strategy: 'trunk', featurePrefix: 'feature/', workBranch: null },
      verification: { buildCommand: null, testCommand: 'npm test' }
    };
    if (options.configOverrides && typeof options.configOverrides === 'object') {
      for (const [key, value] of Object.entries(options.configOverrides)) {
        if (value && typeof value === 'object' && !Array.isArray(value)
          && config[key] && typeof config[key] === 'object' && !Array.isArray(config[key])) {
          config[key] = { ...config[key], ...value };
        } else {
          config[key] = value;
        }
      }
    }
    if (options.specContent) {
      fs.writeFileSync(path.join(dir, '.sdw', 'specs', '00001-demo.md'), options.specContent);
    }
    fs.writeFileSync(path.join(dir, '.sdw', 'config.json'), JSON.stringify(config, null, 2));
    execSync('git add -A && git commit -qm "fixture config"', { cwd: dir });
    const meta = sandbox.createSandbox({ sourceRoot: dir, runId, slug: PROMOTE_SLUG, sandboxDir: sandboxRoot });
    if (typeof options.sandboxSetup === 'function') {
      options.sandboxSetup(meta.absoluteRoot);
    } else if (options.commitSandbox !== false) {
      fs.writeFileSync(path.join(meta.absoluteRoot, 'feature.txt'), 'sandbox work\n');
      execSync('git add feature.txt && git commit -qm "sandbox work"', { cwd: meta.absoluteRoot });
    }
    const state = eligiblePromoteState(runId);
    if (typeof options.mutateState === 'function') options.mutateState(state);
    const stateDir = path.join(meta.absoluteRoot, '.sdw', 'state');
    fs.mkdirSync(stateDir, { recursive: true });
    fs.writeFileSync(path.join(stateDir, `${runId}.state.json`), JSON.stringify(state, null, 2));
    return { dir, meta, runId, sandboxRoot };
  } catch (err) {
    removeRepo(dir);
    removeRepo(sandboxRoot);
    throw err;
  }
}

function removePromoteFixture(fx) {
  if (!fx) return;
  removeRepo(fx.dir);
  removeRepo(fx.sandboxRoot);
}

function promoteSnapshot(dir) {
  return {
    head: gitOut(dir, ['rev-parse', 'HEAD']),
    branch: gitOut(dir, ['rev-parse', '--abbrev-ref', 'HEAD']),
    porcelain: gitOut(dir, ['status', '--porcelain'])
  };
}

function assertPromoteRefusedCleanly(fx, before, result) {
  assert.notEqual(result.status, 0, result.output);
  assert.deepEqual(promoteSnapshot(fx.dir), before, 'real workspace mutated on refusal');
  assert.equal(branchExists(fx.dir, PROMOTE_FEATURE_BRANCH), false, 'feature branch created on refusal');
}

function createOrphanCommit(dir) {
  const original = gitOut(dir, ['rev-parse', '--abbrev-ref', 'HEAD']);
  execSync('git switch -q --orphan promote-orphan', { cwd: dir });
  fs.writeFileSync(path.join(dir, 'orphan.txt'), 'orphan\n');
  execSync('git add orphan.txt && git commit -qm "orphan"', { cwd: dir });
  const sha = gitOut(dir, ['rev-parse', 'HEAD']);
  execSync(`git switch -q ${original}`, { cwd: dir });
  return { sha, original };
}

test('00448 consolidated sdw_sandbox group 16 (8 cases)', async (parent) => {
await parent.test('00093 AC1: sandbox promote subcommand exists in the sdw-run CLI', () => {
  assert.equal(typeof sandbox.promoteSandbox, 'function', 'sandbox.cjs exports promoteSandbox(sourceRoot, runId, sandboxDir, options)');
  const help = spawnSync(process.execPath, [SDW_RUN_CLI, '--help'], { cwd: path.resolve(__dirname, '..'), encoding: 'utf8' });
  const output = `${help.stdout || ''}\n${help.stderr || ''}`;
  assert.equal(help.status, 0, output);
  assert.match(output, /sandbox promote/, 'help names the promote subcommand');
});

await parent.test('00093 AC2: sandbox promote --dry-run prints the plan and mutates nothing', () => {
  const fx = createPromoteFixture();
  try {
    const before = promoteSnapshot(fx.dir);
    const cloneHeadBefore = gitOut(fx.meta.absoluteRoot, ['rev-parse', 'HEAD']);
    const clonePorcelainBefore = gitOut(fx.meta.absoluteRoot, ['status', '--porcelain']);
    const result = runPromote(fx.dir, fx.runId, ['--dry-run']);
    assert.equal(result.status, 0, result.output);
    assert.match(result.output, /dry[- ]?run/i, 'plan is labelled a dry run');
    assert.ok(result.output.includes(sandbox.normalizePath(fx.meta.absoluteRoot)), `plan names the exclusive fence root ${fx.meta.absoluteRoot}`);
    assert.ok(result.output.includes(PROMOTE_FEATURE_BRANCH), 'plan names the feature branch to create or check out');
    assert.match(result.output, /fast-forward/i, 'plan names the fast-forward mode');
    assert.match(result.output, /sandbox work/, 'plan lists the sandbox commit');
    assert.ok(result.output.includes('feature.txt'), 'plan lists changed files in baseCommit..HEAD');
    assert.match(result.output, /gate/i, 'plan names the verification gates that would run');
    assert.match(result.output, /judge|Step 5/i, 'plan names the judge evaluation that would run');
    assert.match(result.output, /review|Step 7/i, 'plan names the review evaluation that would run');
    assert.deepEqual(promoteSnapshot(fx.dir), before, 'dry run mutated the real workspace');
    assert.equal(branchExists(fx.dir, PROMOTE_FEATURE_BRANCH), false, 'dry run created the feature branch');
    assert.equal(gitOut(fx.meta.absoluteRoot, ['rev-parse', 'HEAD']), cloneHeadBefore, 'dry run mutated the clone HEAD');
    assert.equal(gitOut(fx.meta.absoluteRoot, ['status', '--porcelain']), clonePorcelainBefore, 'dry run mutated the clone');
  } finally {
    removePromoteFixture(fx);
  }
});

await parent.test('00093 AC3: promote with an unknown run id exits non-zero naming the run id', () => {
  const dir = createRepo();
  try {
    const result = runPromote(dir, 'missing-run-00093');
    assert.notEqual(result.status, 0, result.output);
    assert.ok(result.output.includes('missing-run-00093'), 'message names the unknown run id');
    assert.doesNotMatch(result.output, /Unknown sandbox action "promote"/, 'promote is a known sandbox action');
  } finally {
    removeRepo(dir);
  }
});

await parent.test('00093 AC3: promote of a cleaned sandbox (missing clone) exits non-zero naming the run id', () => {
  const fx = createPromoteFixture();
  try {
    sandbox.cleanSandbox(fx.dir, fx.runId, fx.sandboxRoot);
    assert.equal(fs.existsSync(fx.meta.absoluteRoot), false, 'clone removed by clean');
    const before = promoteSnapshot(fx.dir);
    const result = runPromote(fx.dir, fx.runId);
    assert.notEqual(result.status, 0, result.output);
    assert.ok(result.output.includes(fx.runId), 'message names the cleaned run id');
    assert.match(result.output, /clean|missing|not found|unknown/i, 'message names the cleaned/missing state');
    assert.deepEqual(promoteSnapshot(fx.dir), before, 'real workspace mutated on refusal');
  } finally {
    removePromoteFixture(fx);
  }
});

await parent.test('00093 AC4: promote refuses when the sandbox run state is not completed', () => {
  const fx = createPromoteFixture({ mutateState: (state) => { state.status = 'paused'; } });
  try {
    const before = promoteSnapshot(fx.dir);
    const result = runPromote(fx.dir, fx.runId);
    assertPromoteRefusedCleanly(fx, before, result);
    assert.match(result.output, /paused|not completed|incomplete/i, 'message names the incomplete run state');
  } finally {
    removePromoteFixture(fx);
  }
});

await parent.test('00093 AC4: promote refuses when a Step 4 task is not accepted', () => {
  const fx = createPromoteFixture({ mutateState: (state) => { state.steps[4].tasks['task-1'].status = 'dispatched'; } });
  try {
    const before = promoteSnapshot(fx.dir);
    const result = runPromote(fx.dir, fx.runId);
    assertPromoteRefusedCleanly(fx, before, result);
    assert.ok(result.output.includes('task-1'), 'message names the unaccepted task');
  } finally {
    removePromoteFixture(fx);
  }
});

await parent.test('00093 AC4: promote refuses when a Step 4 verification gate has not passed', () => {
  const fx = createPromoteFixture({ mutateState: (state) => { state.steps[4].gates.tests.status = 'failed'; } });
  try {
    const before = promoteSnapshot(fx.dir);
    const result = runPromote(fx.dir, fx.runId);
    assertPromoteRefusedCleanly(fx, before, result);
    assert.ok(result.output.includes('tests'), 'message names the failing gate');
    assert.match(result.output, /gate|failed|not passed/i, 'message names the gate failure');
  } finally {
    removePromoteFixture(fx);
  }
});

await parent.test('00093 AC5: promote refuses when the Step 5 score is below threshold', () => {
  const fx = createPromoteFixture({ mutateState: (state) => { state.score = 5; state.scoreThreshold = 8; } });
  try {
    const before = promoteSnapshot(fx.dir);
    const result = runPromote(fx.dir, fx.runId);
    assertPromoteRefusedCleanly(fx, before, result);
    assert.match(result.output, /5/, 'message names the score');
    assert.match(result.output, /8/, 'message names the threshold');
    assert.match(result.output, /score|threshold/i, 'message names score versus threshold');
  } finally {
    removePromoteFixture(fx);
  }
});
});

test('00448 consolidated sdw_sandbox group 15 (8 cases)', async (parent) => {
await parent.test('00106 AC2: sandbox promote resolves an absent threshold to exactly 9', () => {
  const fx = createPromoteFixture({
    configOverrides: { scoreMin: undefined },
    mutateState: (state) => { delete state.scoreThreshold; state.score = 8; }
  });
  try {
    const before = promoteSnapshot(fx.dir);
    const result = runPromote(fx.dir, fx.runId);
    assertPromoteRefusedCleanly(fx, before, result);
    assert.match(result.output, /score 8 is below threshold 9/, 'absent scoreMin and scoreThreshold resolve to exactly 9');
  } finally {
    removePromoteFixture(fx);
  }
});

await parent.test('00093 AC5: promote refuses when the Step 5 score is missing', () => {
  const fx = createPromoteFixture({ mutateState: (state) => { delete state.score; state.scoreThreshold = 8; } });
  try {
    const before = promoteSnapshot(fx.dir);
    const result = runPromote(fx.dir, fx.runId);
    assertPromoteRefusedCleanly(fx, before, result);
    assert.match(result.output, /score/i, 'message names the missing score');
    assert.match(result.output, /missing|8/i, 'message names the missing score or its threshold');
  } finally {
    removePromoteFixture(fx);
  }
});

await parent.test('00093 AC6: promote refuses when the Step 7 review is not completed', () => {
  const fx = createPromoteFixture({
    mutateState: (state) => {
      state.steps[7].status = 'awaiting_review';
      state.steps[7].output = { blockingCount: 0 };
    }
  });
  try {
    const before = promoteSnapshot(fx.dir);
    const result = runPromote(fx.dir, fx.runId);
    assertPromoteRefusedCleanly(fx, before, result);
    assert.match(result.output, /review|Step 7/i, 'message names the review');
    assert.match(result.output, /awaiting_review|not completed|incomplete/i, 'message names the review state');
  } finally {
    removePromoteFixture(fx);
  }
});

await parent.test('00093 AC6: promote refuses when Step 7 recorded blocking findings', () => {
  const fx = createPromoteFixture({
    mutateState: (state) => {
      state.steps[7].status = 'review_failed';
      state.steps[7].output = { blockingCount: 2, passed: false };
    }
  });
  try {
    const before = promoteSnapshot(fx.dir);
    const result = runPromote(fx.dir, fx.runId);
    assertPromoteRefusedCleanly(fx, before, result);
    assert.match(result.output, /review|Step 7|blocking/i, 'message names the review state');
    assert.match(result.output, /2|blocking/i, 'message names the blocking findings');
  } finally {
    removePromoteFixture(fx);
  }
});

await parent.test('00093 AC7: promote refuses an empty baseCommit..HEAD range as nothing to promote', () => {
  const fx = createPromoteFixture({ commitSandbox: false });
  try {
    const before = promoteSnapshot(fx.dir);
    const result = runPromote(fx.dir, fx.runId);
    assertPromoteRefusedCleanly(fx, before, result);
    assert.match(result.output, /nothing to promote/i, 'message states there is nothing to promote');
  } finally {
    removePromoteFixture(fx);
  }
});

await parent.test('00093 AC8: promote refuses a dirty real workspace naming the dirty files and mutates nothing', () => {
  const fx = createPromoteFixture();
  try {
    fs.writeFileSync(path.join(fx.dir, 'dirty.txt'), 'uncommitted\n');
    const before = promoteSnapshot(fx.dir);
    assert.ok(before.porcelain.includes('dirty.txt'), 'fixture is dirty');
    const result = runPromote(fx.dir, fx.runId);
    assert.notEqual(result.status, 0, result.output);
    assert.ok(result.output.includes('dirty.txt'), 'message names the dirty file');
    assert.deepEqual(promoteSnapshot(fx.dir), before, 'real workspace mutated on refusal');
    assert.equal(branchExists(fx.dir, PROMOTE_FEATURE_BRANCH), false, 'feature branch created on refusal');
  } finally {
    removePromoteFixture(fx);
  }
});

await parent.test('00093 AC8: promote refuses a detached real HEAD naming the detached state and mutates nothing', () => {
  const fx = createPromoteFixture();
  try {
    execSync('git checkout -q --detach HEAD', { cwd: fx.dir });
    const before = promoteSnapshot(fx.dir);
    assert.equal(before.branch, 'HEAD', 'fixture HEAD is detached');
    const result = runPromote(fx.dir, fx.runId);
    assert.notEqual(result.status, 0, result.output);
    assert.match(result.output, /detached/i, 'message names the detached state');
    assert.deepEqual(promoteSnapshot(fx.dir), before, 'real workspace mutated on refusal');
    assert.equal(branchExists(fx.dir, PROMOTE_FEATURE_BRANCH), false, 'feature branch created on refusal');
  } finally {
    removePromoteFixture(fx);
  }
});

await parent.test('00093 AC9: promote refuses when baseCommit is not an ancestor of an existing feature branch tip', () => {
  const fx = createPromoteFixture();
  try {
    const orphan = createOrphanCommit(fx.dir);
    execSync(`git branch ${PROMOTE_FEATURE_BRANCH} ${orphan.sha}`, { cwd: fx.dir });
    execSync('git branch -D promote-orphan', { cwd: fx.dir });
    const before = promoteSnapshot(fx.dir);
    const result = runPromote(fx.dir, fx.runId);
    assert.notEqual(result.status, 0, result.output);
    assert.match(result.output, /git fetch/, 'message names the manual fetch rescue command');
    assert.ok(result.output.includes(`sdw-sandbox/${fx.runId}`), 'rescue command names the sandbox branch');
    assert.deepEqual(promoteSnapshot(fx.dir), before, 'real workspace mutated on refusal');
    assert.equal(gitOut(fx.dir, ['rev-parse', PROMOTE_FEATURE_BRANCH]), orphan.sha, 'feature branch tip moved on refusal');
  } finally {
    removePromoteFixture(fx);
  }
});
});

test('00448 consolidated sdw_sandbox group 14 (2 cases)', async (parent) => {
await parent.test('00093 AC9: promote refuses when baseCommit is not an ancestor of the creation source tip', () => {
  const fx = createPromoteFixture();
  try {
    createOrphanCommit(fx.dir);
    execSync('git switch -q promote-orphan', { cwd: fx.dir });
    const before = promoteSnapshot(fx.dir);
    const result = runPromote(fx.dir, fx.runId);
    assert.notEqual(result.status, 0, result.output);
    assert.match(result.output, /git fetch/, 'message names the manual fetch rescue command');
    assert.ok(result.output.includes(`sdw-sandbox/${fx.runId}`), 'rescue command names the sandbox branch');
    assert.deepEqual(promoteSnapshot(fx.dir), before, 'real workspace mutated on refusal');
    assert.equal(branchExists(fx.dir, PROMOTE_FEATURE_BRANCH), false, 'feature branch created on refusal');
  } finally {
    removePromoteFixture(fx);
  }
});

await parent.test('00093 AC10: promote refuses commit ranges containing excluded paths', () => {
  const cases = [
    {
      excludedPath: '.sdw/state/evil.json',
      commitInClone(cloneRoot) {
        fs.writeFileSync(path.join(cloneRoot, '.sdw', 'state', 'evil.json'), '{}\n');
        execSync('git add .sdw/state/evil.json && git commit -qm "excluded state path"', { cwd: cloneRoot });
      }
    },
    {
      excludedPath: '.sdw/sandbox/evil.json',
      commitInClone(cloneRoot) {
        fs.mkdirSync(path.join(cloneRoot, '.sdw', 'sandbox'), { recursive: true });
        fs.writeFileSync(path.join(cloneRoot, '.sdw', 'sandbox', 'evil.json'), '{}\n');
        execSync('git add .sdw/sandbox/evil.json && git commit -qm "excluded sandbox path"', { cwd: cloneRoot });
      }
    },
    {
      excludedPath: '.sdw/sandbox/.sandbox-marker.json',
      commitInClone(cloneRoot) {
        execSync('git add .sdw/sandbox/.sandbox-marker.json && git commit -qm "excluded marker"', { cwd: cloneRoot });
      }
    },
    {
      excludedPath: 'node_modules/evil.js',
      commitInClone(cloneRoot) {
        fs.mkdirSync(path.join(cloneRoot, 'node_modules'), { recursive: true });
        fs.writeFileSync(path.join(cloneRoot, 'node_modules', 'evil.js'), 'module.exports = 1;\n');
        execSync('git add -f node_modules/evil.js && git commit -qm "excluded node_modules"', { cwd: cloneRoot });
      }
    }
  ];
  for (const testCase of cases) {
    const fx = createPromoteFixture();
    try {
      testCase.commitInClone(fx.meta.absoluteRoot);
      const before = promoteSnapshot(fx.dir);
      const result = runPromote(fx.dir, fx.runId);
      assertPromoteRefusedCleanly(fx, before, result);
      assert.ok(result.output.includes(testCase.excludedPath), `message names the excluded path ${testCase.excludedPath}: ${result.output}`);
    } finally {
      removePromoteFixture(fx);
    }
  }
});
});

// --- Spec 00093: sandbox promote workflows & integration (AC11-AC19, test-authoring / TDD red) ---

const PROMOTE_SPEC_CONTENT = [
  '# Specification — Demo',
  '',
  '## Acceptance Criteria',
  '- AC1: The system shall land the sandbox work on the feature branch.',
  '- AC2: The system shall evaluate the merged result before ship-ready.',
  ''
].join('\n');

let promotableCounter = 0;

function gitSucceeds(cwd, args) {
  return spawnSync('git', args, { cwd, encoding: 'utf8' }).status === 0;
}

function isAncestor(dir, ancestor, descendant) {
  return gitSucceeds(dir, ['merge-base', '--is-ancestor', ancestor, descendant]);
}

function writeScript(scriptsDir, name, body) {
  const scriptPath = path.join(scriptsDir, name);
  fs.writeFileSync(scriptPath, body, 'utf8');
  return scriptPath;
}

function gateScriptBody(mode) {
  return `'use strict';
const fs = require('fs');
const path = require('path');
try { fs.appendFileSync(path.join(__dirname, 'gate-invoked.txt'), 'ran\\n'); } catch (e) {}
const MODE = ${JSON.stringify(mode)};
if (MODE === 'fail') {
  console.error('verification gate test failed: intentional gate failure');
  process.exit(1);
}
if (MODE === 'flag' && fs.existsSync(path.join(__dirname, 'gate-fail.flag'))) {
  console.error('verification gate test failed: gate-fail.flag present');
  process.exit(1);
}
process.exit(0);
`;
}

function reviewScriptBody(mode) {
  return `'use strict';
const fs = require('fs');
const path = require('path');
try { fs.writeFileSync(path.join(__dirname, 'review-invoked.txt'), 'ran\\n'); } catch (e) {}
const MODE = ${JSON.stringify(mode)};
if (MODE === 'fail') {
  try {
    fs.writeFileSync(path.join(__dirname, 'review-report.json'), JSON.stringify({
      passed: false,
      blockingCount: 1,
      findings: [{ id: 'CR-001', defectClass: 'correctness', file: 'feature.txt', line: 1, evidence: 'blocking defect', otherLocations: [], severity: 'critical' }],
      summary: 'blocking finding recorded by the post-merge review command'
    }, null, 2));
  } catch (e) {}
  console.error('post-merge review failed with a blocking finding');
  process.exit(1);
}
if (MODE === 'commit-once') {
  const flag = path.join(__dirname, 'review-commit.flag');
  if (!fs.existsSync(flag)) {
    fs.writeFileSync(flag, 'committed\\n');
    try {
      const { execSync } = require('child_process');
      fs.writeFileSync('fixer.txt', 'fixer commit from post-merge review\\n');
      execSync('git add fixer.txt && git commit -qm "post-merge review fixer"', { cwd: process.cwd(), encoding: 'utf8' });
    } catch (e) {
      console.error('review commit-once fixture failed: ' + e.message);
      process.exit(1);
    }
  }
}
process.exit(0);
`;
}

function judgeScriptBody(mode) {
  return `'use strict';
const fs = require('fs');
const path = require('path');
try { fs.writeFileSync(path.join(__dirname, 'judge-invoked.txt'), 'ran\\n'); } catch (e) {}
const MODE = ${JSON.stringify(mode)};
function pick(candidates) {
  for (const candidate of candidates) {
    if (candidate && typeof candidate === 'string' && candidate.charAt(0) !== '{' && fs.existsSync(candidate)) return candidate;
  }
  return null;
}
const verdictFile = pick([process.argv[2], process.env.SDW_JUDGE_VERDICT]);
const criteriaFile = pick([process.argv[3], process.env.SDW_JUDGE_CRITERIA]);
const promptFile = pick([process.argv[4], process.env.SDW_JUDGE_PROMPT]);
let ids = [];
for (const source of [criteriaFile, promptFile]) {
  if (!source) continue;
  const text = fs.readFileSync(source, 'utf8');
  for (const match of text.matchAll(/^- (AC\\d+):/gm)) {
    if (!ids.includes(match[1])) ids.push(match[1]);
  }
  if (ids.length > 0) break;
}
if (ids.length === 0) ids = ['AC1'];
let verdict;
if (MODE === 'missing') {
  verdict = { verdicts: ids.map((id) => ({ id, verdict: 'verified', evidence: 'feature.txt' })) };
} else if (MODE === 'low') {
  const verdicts = ids.map((id, index) => ({ id, verdict: index === 0 ? 'verified' : 'failed', evidence: 'feature.txt' }));
  const verified = verdicts.filter((entry) => entry.verdict === 'verified').length;
  verdict = {
    score: Math.round((verified / ids.length) * 10),
    verdicts,
    qualitativeFindings: { quality: 'partial', simplicity: 'partial', performance: 'partial' },
    notes: 'intentionally below threshold'
  };
} else if (MODE === 'noop') {
  verdict = null;
} else {
  verdict = {
    score: 10,
    verdicts: ids.map((id) => ({ id, verdict: 'verified', evidence: 'feature.txt' })),
    qualitativeFindings: { quality: 'sound', simplicity: 'simple', performance: 'fine' },
    notes: 'merged result satisfies every criterion'
  };
}
if (verdictFile && verdict) fs.writeFileSync(verdictFile, JSON.stringify(verdict, null, 2) + '\\n', 'utf8');
`;
}

// A promote fixture whose post-merge gates, judge, and review run synchronously
// through the existing Step 4/5/7 command-mode contracts (spec Notes: command
// judge runs inside promote; command review is delegated exactly as Step 7).
function createPromotableFixture(options = {}) {
  const scriptsDir = fs.mkdtempSync(path.join(os.tmpdir(), `sdw-promote-scripts-${process.pid}-${++promotableCounter}-`));
  try {
    const gateScript = writeScript(scriptsDir, 'gate.cjs', gateScriptBody(options.gateMode || 'pass'));
    const judgeScript = writeScript(scriptsDir, 'judge.cjs', judgeScriptBody(options.judgeMode || 'pass'));
    const reviewScript = writeScript(scriptsDir, 'review.cjs', reviewScriptBody(options.reviewMode || 'pass'));
    const flagPath = path.join(scriptsDir, 'gate-fail.flag');
    if (options.gateMode === 'flag' && options.gateFlagged !== false) {
      fs.writeFileSync(flagPath, 'fail\n');
    }
    const configOverrides = {
      verification: { buildCommand: null, testCommand: `node "${gateScript}"` },
      scoring: {
        judgeMode: 'command',
        judgeCommand: `node "${judgeScript}" {verdictFile} {criteriaFile} {promptFile}`
      },
      codeReview: { mode: 'command', command: `node "${reviewScript}"`, maxIterations: 1 }
    };
    if (options.configOverrides && typeof options.configOverrides === 'object') {
      for (const [key, value] of Object.entries(options.configOverrides)) {
        if (value && typeof value === 'object' && !Array.isArray(value)
          && configOverrides[key] && typeof configOverrides[key] === 'object') {
          configOverrides[key] = { ...configOverrides[key], ...value };
        } else {
          configOverrides[key] = value;
        }
      }
    }
    const fx = createPromoteFixture({
      ...options,
      configOverrides,
      specContent: options.specContent || PROMOTE_SPEC_CONTENT
    });
    return { ...fx, scriptsDir, gateScript, judgeScript, reviewScript, flagPath };
  } catch (err) {
    removeRepo(scriptsDir);
    throw err;
  }
}

function removePromotableFixture(fx) {
  if (!fx) return;
  removePromoteFixture(fx);
  removeRepo(fx.scriptsDir);
}

function readPromoteMetadata(fx) {
  return sandbox.readMetadata(fx.dir, fx.runId, fx.sandboxRoot);
}

function assertPendingEvaluation(fx) {
  const meta = readPromoteMetadata(fx);
  assert.ok(meta, 'sandbox metadata exists');
  assert.equal(meta.promoteStatus, 'pending-eval', `promotion must be recorded pending-eval, got: ${JSON.stringify(meta)}`);
  assert.notEqual(meta.status, 'promoted', 'pending promotion must not be marked promoted');
  assert.ok(!meta.promotedAt, 'promotedAt must stay unset while pending evaluation');
  assert.equal(meta.promotedFeatureBranch, PROMOTE_FEATURE_BRANCH, 'pending promotion names the feature branch');
  assert.ok(meta.prePromoteTip, 'pending promotion records prePromoteTip');
  return meta;
}

function assertShipReadyMetadata(fx) {
  const meta = readPromoteMetadata(fx);
  assert.ok(meta, 'sandbox metadata exists');
  assert.equal(meta.status, 'promoted', `metadata status must be promoted, got: ${JSON.stringify(meta)}`);
  assert.equal(meta.promoteStatus, 'ship-ready', `metadata must be ship-ready, got: ${JSON.stringify(meta)}`);
  assert.ok(meta.promotedAt, 'promotedAt is recorded');
  assert.equal(meta.promotedFeatureBranch, PROMOTE_FEATURE_BRANCH);
  assert.ok(meta.prePromoteTip, 'prePromoteTip is recorded');
  const head = gitOut(fx.dir, ['rev-parse', 'HEAD']);
  const recordedTip = meta.promotedCommit || meta.postMergeTip || meta.promoteCommit || meta.promotedTip || meta.finalTip;
  assert.equal(recordedTip, head, 'recorded promote/post-merge tip equals the feature branch tip');
  const metaText = JSON.stringify(meta);
  assert.match(metaText, /10/, 'post-merge score is recorded in the metadata');
  assert.match(metaText, /passed/, 'post-merge gate results are recorded in the metadata');
  return meta;
}

test('00448 consolidated sdw_sandbox group 13 (8 cases)', async (parent) => {
await parent.test('00093 AC11: promote creates the absent feature branch from current HEAD, checks it out, fetches and merges the sandbox branch', () => {
  const fx = createPromotableFixture();
  try {
    const originalBranch = gitOut(fx.dir, ['rev-parse', '--abbrev-ref', 'HEAD']);
    const sandboxTip = gitOut(fx.meta.absoluteRoot, ['rev-parse', 'HEAD']);
    assert.equal(branchExists(fx.dir, PROMOTE_FEATURE_BRANCH), false, 'feature branch starts absent');

    const result = runPromote(fx.dir, fx.runId);
    assert.equal(result.status, 0, result.output);
    assert.equal(gitOut(fx.dir, ['rev-parse', '--abbrev-ref', 'HEAD']), PROMOTE_FEATURE_BRANCH, 'workspace is checked out on the feature branch');
    assert.notEqual(gitOut(fx.dir, ['rev-parse', '--abbrev-ref', 'HEAD']), originalBranch);
    assert.ok(branchExists(fx.dir, `sdw-sandbox/${fx.runId}`), 'sandbox branch was fetched into the real repo');
    assert.equal(gitOut(fx.dir, ['rev-parse', `refs/heads/sdw-sandbox/${fx.runId}`]), sandboxTip, 'fetched sandbox branch tip matches the clone tip (fetch from the shallow clone)');
    assert.ok(isAncestor(fx.dir, sandboxTip, PROMOTE_FEATURE_BRANCH), 'sandbox commits merged into the feature branch');
    assert.match(fs.readFileSync(path.join(fx.dir, 'feature.txt'), 'utf8'), /sandbox work/);
    const meta = assertShipReadyMetadata(fx);
    assert.equal(meta.prePromoteTip, fx.meta.baseCommit, 'feature branch was created from current HEAD (the base commit)');
  } finally {
    removePromotableFixture(fx);
  }
});

await parent.test('00093 AC11: promote creates the absent feature branch from the configured local work lane tip', () => {
  const fx = createPromotableFixture({ configOverrides: { branching: { workBranch: 'develop' } } });
  try {
    const originalBranch = gitOut(fx.dir, ['rev-parse', '--abbrev-ref', 'HEAD']);
    execSync('git switch -qc develop', { cwd: fx.dir });
    fs.writeFileSync(path.join(fx.dir, 'lane.txt'), 'lane work\n');
    execSync('git add lane.txt && git commit -qm "lane work"', { cwd: fx.dir });
    const laneTip = gitOut(fx.dir, ['rev-parse', 'HEAD']);
    execSync(`git switch -q ${originalBranch}`, { cwd: fx.dir });
    assert.equal(branchExists(fx.dir, PROMOTE_FEATURE_BRANCH), false, 'feature branch starts absent');

    const result = runPromote(fx.dir, fx.runId);
    assert.equal(result.status, 0, result.output);
    assert.equal(gitOut(fx.dir, ['rev-parse', '--abbrev-ref', 'HEAD']), PROMOTE_FEATURE_BRANCH);
    assert.ok(isAncestor(fx.dir, laneTip, PROMOTE_FEATURE_BRANCH), 'feature branch was created from the work lane tip');
    assert.ok(isAncestor(fx.dir, gitOut(fx.meta.absoluteRoot, ['rev-parse', 'HEAD']), PROMOTE_FEATURE_BRANCH), 'sandbox commits merged into the feature branch');
    assert.ok(fs.existsSync(path.join(fx.dir, 'lane.txt')), 'work lane content is present on the feature branch');
    const meta = assertShipReadyMetadata(fx);
    assert.equal(meta.prePromoteTip, laneTip, 'prePromoteTip is the work lane tip the feature branch was created from');
  } finally {
    removePromotableFixture(fx);
  }
});

await parent.test('00093 AC11: promote checks out an existing feature branch and merges without losing its own commits', () => {
  const fx = createPromotableFixture();
  try {
    const originalBranch = gitOut(fx.dir, ['rev-parse', '--abbrev-ref', 'HEAD']);
    execSync(`git switch -qc ${PROMOTE_FEATURE_BRANCH}`, { cwd: fx.dir });
    fs.writeFileSync(path.join(fx.dir, 'own.txt'), 'feature own work\n');
    execSync('git add own.txt && git commit -qm "feature own work"', { cwd: fx.dir });
    const featureTip = gitOut(fx.dir, ['rev-parse', 'HEAD']);
    execSync(`git switch -q ${originalBranch}`, { cwd: fx.dir });
    const sandboxTip = gitOut(fx.meta.absoluteRoot, ['rev-parse', 'HEAD']);

    const result = runPromote(fx.dir, fx.runId);
    assert.equal(result.status, 0, result.output);
    assert.equal(gitOut(fx.dir, ['rev-parse', '--abbrev-ref', 'HEAD']), PROMOTE_FEATURE_BRANCH, 'workspace checked out on the existing feature branch');
    assert.ok(isAncestor(fx.dir, featureTip, PROMOTE_FEATURE_BRANCH), 'pre-existing feature commits are preserved');
    assert.ok(isAncestor(fx.dir, sandboxTip, PROMOTE_FEATURE_BRANCH), 'sandbox commits merged in');
    const parents = gitOut(fx.dir, ['rev-list', '--parents', '-n', '1', 'HEAD']).split(/\s+/).slice(1);
    assert.equal(parents.length, 2, 'divergent tips land as a true merge commit');
    assert.ok(fs.existsSync(path.join(fx.dir, 'own.txt')));
    assert.ok(fs.existsSync(path.join(fx.dir, 'feature.txt')));
    const meta = assertShipReadyMetadata(fx);
    assert.equal(meta.prePromoteTip, featureTip, 'prePromoteTip is the existing feature branch tip before the merge');
  } finally {
    removePromotableFixture(fx);
  }
});

await parent.test('00093 AC11: a divergent local sdw-sandbox branch halts promotion without overwriting it', () => {
  const fx = createPromotableFixture();
  try {
    const orphan = createOrphanCommit(fx.dir);
    execSync(`git branch sdw-sandbox/${fx.runId} ${orphan.sha}`, { cwd: fx.dir });
    const sandboxTip = gitOut(fx.meta.absoluteRoot, ['rev-parse', 'HEAD']);

    const result = runPromote(fx.dir, fx.runId);
    assert.notEqual(result.status, 0, result.output);
    assert.ok(result.output.includes(`sdw-sandbox/${fx.runId}`), 'message names the divergent sandbox branch');
    assert.equal(gitOut(fx.dir, ['rev-parse', `refs/heads/sdw-sandbox/${fx.runId}`]), orphan.sha, 'divergent branch tip was not overwritten');
    if (branchExists(fx.dir, PROMOTE_FEATURE_BRANCH)) {
      assert.ok(!isAncestor(fx.dir, sandboxTip, PROMOTE_FEATURE_BRANCH), 'no merge landed on the feature branch');
    }
    assert.equal(gitOut(fx.meta.absoluteRoot, ['rev-parse', 'HEAD']), sandboxTip, 'clone untouched');
  } finally {
    removePromotableFixture(fx);
  }
});

await parent.test('00093 AC12: a conflicting merge aborts, restores the original branch, and leaves the feature tip and clone untouched', () => {
  const fx = createPromotableFixture({
    commitSandbox: false,
    sandboxSetup(cloneRoot) {
      fs.writeFileSync(path.join(cloneRoot, 'shared.txt'), 'sandbox line\n');
      execSync('git add shared.txt && git commit -qm "sandbox shared"', { cwd: cloneRoot });
    }
  });
  try {
    const originalBranch = gitOut(fx.dir, ['rev-parse', '--abbrev-ref', 'HEAD']);
    execSync(`git switch -qc ${PROMOTE_FEATURE_BRANCH}`, { cwd: fx.dir });
    fs.writeFileSync(path.join(fx.dir, 'shared.txt'), 'feature line\n');
    execSync('git add shared.txt && git commit -qm "feature shared"', { cwd: fx.dir });
    const prePromoteTip = gitOut(fx.dir, ['rev-parse', 'HEAD']);
    execSync(`git switch -q ${originalBranch}`, { cwd: fx.dir });
    const cloneHeadBefore = gitOut(fx.meta.absoluteRoot, ['rev-parse', 'HEAD']);
    const clonePorcelainBefore = gitOut(fx.meta.absoluteRoot, ['status', '--porcelain']);

    const result = runPromote(fx.dir, fx.runId);
    assert.notEqual(result.status, 0, result.output);
    assert.ok(result.output.includes('shared.txt'), `message names the conflicting file: ${result.output}`);
    assert.equal(gitOut(fx.dir, ['rev-parse', PROMOTE_FEATURE_BRANCH]), prePromoteTip, 'feature branch stays at its pre-promote tip');
    assert.equal(gitOut(fx.dir, ['rev-parse', '--abbrev-ref', 'HEAD']), originalBranch, 'workspace switched back to its original branch');
    assert.equal(fs.existsSync(path.join(fx.dir, '.git', 'MERGE_HEAD')), false, 'no merge is left in progress');
    assert.equal(fs.existsSync(path.join(fx.dir, 'shared.txt')), false, 'original branch working tree restored');
    assert.equal(gitOut(fx.meta.absoluteRoot, ['rev-parse', 'HEAD']), cloneHeadBefore, 'clone HEAD untouched');
    assert.equal(gitOut(fx.meta.absoluteRoot, ['status', '--porcelain']), clonePorcelainBefore, 'clone working tree untouched');
    const meta = readPromoteMetadata(fx);
    assert.ok(!meta || (meta.promoteStatus !== 'ship-ready' && meta.status !== 'promoted'), 'nothing is recorded as promoted on conflict');
  } finally {
    removePromotableFixture(fx);
  }
});

await parent.test('00093 AC13: a failing post-merge verification gate exits non-zero, records pending evaluation, and keeps the merge', () => {
  const fx = createPromotableFixture({ gateMode: 'fail' });
  try {
    const sandboxTip = gitOut(fx.meta.absoluteRoot, ['rev-parse', 'HEAD']);

    const result = runPromote(fx.dir, fx.runId);
    assert.notEqual(result.status, 0, result.output);
    assert.match(result.output, /gate/i, 'message names the gate failure');
    assert.match(result.output, /test/i, 'message names the failed test gate');
    assert.ok(fs.existsSync(path.join(fx.scriptsDir, 'gate-invoked.txt')), 'the configured gate actually ran on the feature branch');
    assert.equal(fs.existsSync(path.join(fx.scriptsDir, 'judge-invoked.txt')), false, 'judge does not run after a failed gate (pipeline order)');
    assertPendingEvaluation(fx);
    assert.ok(branchExists(fx.dir, PROMOTE_FEATURE_BRANCH), 'merge landed on the feature branch');
    assert.ok(isAncestor(fx.dir, sandboxTip, PROMOTE_FEATURE_BRANCH), 'the merge was not reverted automatically');
    assert.match(gitOut(fx.dir, ['show', `${PROMOTE_FEATURE_BRANCH}:feature.txt`]), /sandbox work/);
    assert.ok(fs.existsSync(fx.meta.absoluteRoot), 'clone kept');
  } finally {
    removePromotableFixture(fx);
  }
});

await parent.test('00093 AC14: a fully passing promotion is recorded ship-ready with report, keeps the clone, proposes clean, and pushes nothing', () => {
  const fx = createPromotableFixture();
  try {
    const sandboxTip = gitOut(fx.meta.absoluteRoot, ['rev-parse', 'HEAD']);
    const result = runPromote(fx.dir, fx.runId);
    assert.equal(result.status, 0, result.output);
    assert.ok(fs.existsSync(path.join(fx.scriptsDir, 'gate-invoked.txt')), 'real verification gates ran');
    assert.ok(fs.existsSync(path.join(fx.scriptsDir, 'judge-invoked.txt')), 'post-merge judge ran');
    assert.ok(fs.existsSync(path.join(fx.scriptsDir, 'review-invoked.txt')), 'post-merge review ran');

    const head = gitOut(fx.dir, ['rev-parse', 'HEAD']);
    const meta = assertShipReadyMetadata(fx);
    assert.ok(isAncestor(fx.dir, sandboxTip, head), 'feature branch contains the sandbox commits');

    const reportPath = sandbox.getReportPath(fx.dir, fx.runId, fx.sandboxRoot);
    assert.ok(fs.existsSync(reportPath), `report exists at ${reportPath}`);
    const report = fs.readFileSync(reportPath, 'utf8');
    const promotionIndex = report.indexOf('## Promotion');
    assert.ok(promotionIndex >= 0, 'report gains a Promotion section');
    const promotionSection = report.slice(promotionIndex);
    assert.ok(promotionSection.includes(PROMOTE_FEATURE_BRANCH), 'promotion section names the feature branch');
    assert.ok(promotionSection.includes(meta.prePromoteTip), 'promotion section records the pre-merge tip');
    assert.ok(promotionSection.includes(head), 'promotion section records the post-merge tip');
    assert.ok(promotionSection.includes(sandboxTip) || promotionSection.includes(meta.promotedCommit || ''), 'promotion section records the promote commit');
    assert.match(promotionSection, /ship-ready/, 'promotion section marks ship-ready');
    assert.match(promotionSection, /10/, 'promotion section records the post-merge score');
    assert.match(promotionSection, /passed/, 'promotion section records gate results');

    assert.ok(fs.existsSync(fx.meta.absoluteRoot), 'clone is kept for inspection');
    assert.ok(result.output.includes(`sandbox clean --run-id ${fx.runId}`), 'output proposes sandbox clean');
    assert.doesNotMatch(result.output, /created pull request|opened pull request|pushed to/i, 'promotion opens no pull request and pushes nothing');
    assert.equal(gitOut(fx.dir, ['remote']), '', 'no remote was added or contacted');
    assert.equal(gitSucceeds(fx.dir, ['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{upstream}']), false, 'feature branch has no upstream (nothing pushed)');
  } finally {
    removePromotableFixture(fx);
  }
});

await parent.test('00093 AC15: a below-threshold post-merge judge score refuses ship-ready and leaves the merge pending', () => {
  const fx = createPromotableFixture({ judgeMode: 'low' });
  try {
    const sandboxTip = gitOut(fx.meta.absoluteRoot, ['rev-parse', 'HEAD']);
    const result = runPromote(fx.dir, fx.runId);
    assert.notEqual(result.status, 0, result.output);
    assert.ok(fs.existsSync(path.join(fx.scriptsDir, 'judge-invoked.txt')), 'post-merge judge evaluated the merged result');
    assert.match(result.output, /judge|score|Step 5/i, 'message names the judge or score refusal');
    assert.match(result.output, /5|below|threshold/i, 'message names the score versus threshold');
    assertPendingEvaluation(fx);
    assert.ok(isAncestor(fx.dir, sandboxTip, PROMOTE_FEATURE_BRANCH), 'merge left in place (no automatic revert)');
    assert.ok(fs.existsSync(fx.meta.absoluteRoot), 'clone kept');
  } finally {
    removePromotableFixture(fx);
  }
});
});

test('00448 consolidated sdw_sandbox group 12 (7 cases)', async (parent) => {
await parent.test('00093 AC15: a missing post-merge judge score refuses ship-ready and leaves the merge pending', () => {
  const fx = createPromotableFixture({ judgeMode: 'missing' });
  try {
    const sandboxTip = gitOut(fx.meta.absoluteRoot, ['rev-parse', 'HEAD']);
    const result = runPromote(fx.dir, fx.runId);
    assert.notEqual(result.status, 0, result.output);
    assert.ok(fs.existsSync(path.join(fx.scriptsDir, 'judge-invoked.txt')), 'post-merge judge was invoked');
    assert.match(result.output, /judge|score|Step 5/i, 'message names the missing score refusal');
    assertPendingEvaluation(fx);
    assert.ok(isAncestor(fx.dir, sandboxTip, PROMOTE_FEATURE_BRANCH), 'merge left in place (no automatic revert)');
  } finally {
    removePromotableFixture(fx);
  }
});

await parent.test('00093 AC15: a stale command-mode judge verdict from a previous tip is discarded, not accepted for the current tip', () => {
  const fx = createPromotableFixture({ judgeMode: 'noop' });
  try {
    const evalDir = path.join(path.dirname(fx.meta.absoluteRoot), 'promote-eval');
    fs.mkdirSync(evalDir, { recursive: true });
    const staleVerdict = {
      score: 10,
      verdicts: [
        { id: 'AC1', verdict: 'verified', evidence: 'feature.txt' },
        { id: 'AC2', verdict: 'verified', evidence: 'feature.txt' }
      ],
      qualitativeFindings: { quality: 'sound', simplicity: 'simple', performance: 'fine' },
      notes: 'stale verdict written for a previous tip'
    };
    fs.writeFileSync(path.join(evalDir, 'promote-judge.verdict.json'), JSON.stringify(staleVerdict, null, 2) + '\n');
    fs.writeFileSync(path.join(evalDir, 'promote-judge.verdict-tip.txt'), `${fx.meta.baseCommit}\n`);
    const sandboxTip = gitOut(fx.meta.absoluteRoot, ['rev-parse', 'HEAD']);
    const result = runPromote(fx.dir, fx.runId);
    assert.notEqual(result.status, 0, result.output);
    assert.ok(fs.existsSync(path.join(fx.scriptsDir, 'judge-invoked.txt')), 'command-mode judge ran');
    assert.match(result.output, /judge|score|Step 5/i, 'message names the missing fresh verdict refusal');
    assertPendingEvaluation(fx);
    assert.ok(isAncestor(fx.dir, sandboxTip, PROMOTE_FEATURE_BRANCH), 'merge left in place (no automatic revert)');
  } finally {
    removePromotableFixture(fx);
  }
});

await parent.test('00093 AC13: verification gates re-run when the post-merge review moves the tip', () => {
  const fx = createPromotableFixture({ reviewMode: 'commit-once' });
  try {
    const result = runPromote(fx.dir, fx.runId);
    assert.equal(result.status, 0, result.output);
    const gateRuns = fs.readFileSync(path.join(fx.scriptsDir, 'gate-invoked.txt'), 'utf8').split('ran').filter(Boolean).length;
    assert.ok(gateRuns >= 2, `gates re-ran on the new tip after the review fixer commit (runs: ${gateRuns})`);
    assertShipReadyMetadata(fx);
  } finally {
    removePromotableFixture(fx);
  }
});

await parent.test('00093 AC16: a post-merge review recording a blocking finding refuses ship-ready and leaves the merge pending', () => {
  const fx = createPromotableFixture({ reviewMode: 'fail' });
  try {
    const sandboxTip = gitOut(fx.meta.absoluteRoot, ['rev-parse', 'HEAD']);
    const result = runPromote(fx.dir, fx.runId);
    assert.notEqual(result.status, 0, result.output);
    assert.ok(fs.existsSync(path.join(fx.scriptsDir, 'review-invoked.txt')), 'delegated post-merge review ran on the merged result');
    assert.match(result.output, /review|Step 7|blocking/i, 'message names the review refusal');
    assertPendingEvaluation(fx);
    assert.ok(isAncestor(fx.dir, sandboxTip, PROMOTE_FEATURE_BRANCH), 'merge left in place (no automatic revert)');
    assert.ok(fs.existsSync(fx.meta.absoluteRoot), 'clone kept');
  } finally {
    removePromotableFixture(fx);
  }
});

await parent.test('00093 AC16: an incomplete post-merge review (command mode without a command) refuses ship-ready', () => {
  const fx = createPromotableFixture({ configOverrides: { codeReview: { mode: 'command', command: null } } });
  try {
    const sandboxTip = gitOut(fx.meta.absoluteRoot, ['rev-parse', 'HEAD']);
    const result = runPromote(fx.dir, fx.runId);
    assert.notEqual(result.status, 0, result.output);
    assert.match(result.output, /review|Step 7/i, 'message names the incomplete review');
    assertPendingEvaluation(fx);
    assert.ok(isAncestor(fx.dir, sandboxTip, PROMOTE_FEATURE_BRANCH), 'merge left in place (no automatic revert)');
  } finally {
    removePromotableFixture(fx);
  }
});

await parent.test('00093 AC17: promoting an already ship-ready run reports the existing promotion without merging again', () => {
  const fx = createPromotableFixture();
  try {
    const first = runPromote(fx.dir, fx.runId);
    assert.equal(first.status, 0, first.output);
    assertShipReadyMetadata(fx);
    const tipAfterFirst = gitOut(fx.dir, ['rev-parse', PROMOTE_FEATURE_BRANCH]);
    const countAfterFirst = gitOut(fx.dir, ['rev-list', '--count', PROMOTE_FEATURE_BRANCH]);

    const second = runPromote(fx.dir, fx.runId);
    assert.equal(second.status, 0, second.output);
    assert.match(second.output, /already|ship-ready|promoted/i, 'second run reports the existing promotion');
    assert.ok(second.output.includes(fx.runId) || second.output.includes(PROMOTE_FEATURE_BRANCH), 'report names the promoted run or branch');
    assert.equal(gitOut(fx.dir, ['rev-parse', PROMOTE_FEATURE_BRANCH]), tipAfterFirst, 'no second merge moved the feature branch');
    assert.equal(gitOut(fx.dir, ['rev-list', '--count', PROMOTE_FEATURE_BRANCH]), countAfterFirst, 'no second merge commit was created');
    assertShipReadyMetadata(fx);
  } finally {
    removePromotableFixture(fx);
  }
});

await parent.test('00093 AC17: promoting a pending-evaluation run resumes evaluation without merging again', () => {
  const fx = createPromotableFixture({ gateMode: 'flag' });
  try {
    const first = runPromote(fx.dir, fx.runId);
    assert.notEqual(first.status, 0, first.output);
    assertPendingEvaluation(fx);
    const tipAfterMerge = gitOut(fx.dir, ['rev-parse', PROMOTE_FEATURE_BRANCH]);
    const countAfterMerge = gitOut(fx.dir, ['rev-list', '--count', PROMOTE_FEATURE_BRANCH]);
    assert.ok(fs.existsSync(fx.flagPath), 'gate flag fixture is in place');

    fs.rmSync(fx.flagPath, { force: true });
    const second = runPromote(fx.dir, fx.runId);
    assert.equal(second.status, 0, second.output);
    assert.match(second.output, /resum|pending|ship-ready|promot/i, 'resume reports the completed promotion');
    assert.equal(gitOut(fx.dir, ['rev-parse', PROMOTE_FEATURE_BRANCH]), tipAfterMerge, 'resume did not merge a second time');
    assert.equal(gitOut(fx.dir, ['rev-list', '--count', PROMOTE_FEATURE_BRANCH]), countAfterMerge, 'resume created no second merge commit');
    assertShipReadyMetadata(fx);
    assert.ok(fs.existsSync(fx.meta.absoluteRoot), 'clone kept through resume');
  } finally {
    removePromotableFixture(fx);
  }
});
});

function promoteEvalDir(fx) {
  return path.join(path.dirname(fx.meta.absoluteRoot), 'promote-eval');
}

function writePassingPromoteVerdict(verdictFile) {
  const verdict = {
    score: 10,
    verdicts: [
      { id: 'AC1', verdict: 'verified', evidence: 'feature.txt' },
      { id: 'AC2', verdict: 'verified', evidence: 'feature.txt' }
    ],
    qualitativeFindings: { quality: 'sound', simplicity: 'simple', performance: 'fine' },
    notes: 'merged result satisfies every criterion'
  };
  fs.mkdirSync(path.dirname(verdictFile), { recursive: true });
  fs.writeFileSync(verdictFile, JSON.stringify(verdict, null, 2) + '\n', 'utf8');
}

function writePassingPromoteReviewReport(reportFile) {
  fs.mkdirSync(path.dirname(reportFile), { recursive: true });
  fs.writeFileSync(reportFile, JSON.stringify({ passed: true, blockingCount: 0, findings: [], summary: 'merged result reviewed clean' }, null, 2) + '\n', 'utf8');
}

test('00448 consolidated sdw_sandbox group 11 (2 cases)', async (parent) => {
await parent.test('00093 CR-001/CR-002: subagent judge envelope names the promote-eval artifacts and a verdict bound to a moved tip is discarded instead of looping', () => {
  const fx = createPromotableFixture({ reviewMode: 'commit-once', configOverrides: { scoring: { judgeMode: 'subagent', judgeCommand: null } } });
  try {
    const evalDir = promoteEvalDir(fx);
    const expectedPrompt = sandbox.normalizePath(path.join(evalDir, 'promote-judge.prompt.md'));
    const expectedVerdict = sandbox.normalizePath(path.join(evalDir, 'promote-judge.verdict.json'));
    const first = runPromote(fx.dir, fx.runId);
    assert.equal(first.status, 5, first.output);
    assertPendingEvaluation(fx);
    const envelopePath = path.join(evalDir, 'promote-judge.envelope.json');
    assert.ok(fs.existsSync(envelopePath), 'promote judge envelope is written');
    const envelope = JSON.parse(fs.readFileSync(envelopePath, 'utf8'));
    assert.equal(envelope.promptFile, expectedPrompt, 'judge envelope promptFile names the promote-eval prompt');
    assert.equal(envelope.verdictFile, expectedVerdict, 'judge envelope verdictFile names the promote-eval verdict');
    assert.ok(!envelope.promptFile.includes('.sdw/state'), 'judge envelope must not name the Step 5 run artifacts');
    assert.ok(!envelope.verdictFile.includes('.sdw/state'), 'judge envelope must not name the Step 5 run artifacts');
    assert.ok(fs.existsSync(expectedPrompt), 'judge envelope promptFile exists');
    assert.match(envelope.submitCommand, /sandbox promote/, 'judge envelope submit command resumes promotion');
    assert.ok(envelope.submitCommand.includes(fx.runId), 'judge envelope submit command names the run id');

    writePassingPromoteVerdict(expectedVerdict);
    const second = runPromote(fx.dir, fx.runId);
    assert.equal(second.status, 5, second.output);
    assertPendingEvaluation(fx);
    assert.ok(fs.existsSync(path.join(fx.dir, 'fixer.txt')), 'the review fixer commit moved the feature tip');
    assert.ok(!fs.existsSync(expectedVerdict), 'stale verdict bound to the previous tip is discarded');

    writePassingPromoteVerdict(expectedVerdict);
    const third = runPromote(fx.dir, fx.runId);
    assert.equal(third.status, 0, third.output);
    assertShipReadyMetadata(fx);
  } finally {
    removePromotableFixture(fx);
  }
});

await parent.test('00093 CR-002/CR-003: subagent review envelope names the promote-eval artifacts and a report bound to a moved tip is discarded', () => {
  const fx = createPromotableFixture({ configOverrides: { codeReview: { mode: 'subagent' } } });
  try {
    const evalDir = promoteEvalDir(fx);
    const expectedPrompt = sandbox.normalizePath(path.join(evalDir, 'promote-review.prompt.md'));
    const expectedReport = sandbox.normalizePath(path.join(evalDir, 'promote-review.report.json'));
    const first = runPromote(fx.dir, fx.runId);
    assert.equal(first.status, 5, first.output);
    assertPendingEvaluation(fx);
    const envelopePath = path.join(evalDir, 'promote-review.envelope.json');
    assert.ok(fs.existsSync(envelopePath), 'promote review envelope is written');
    const envelope = JSON.parse(fs.readFileSync(envelopePath, 'utf8'));
    assert.equal(envelope.reportFile, expectedReport, 'review envelope reportFile names the promote-eval report');
    assert.equal(envelope.promptFile, expectedPrompt, 'review envelope promptFile names the promote-eval prompt');
    assert.ok(!envelope.reportFile.includes('.sdw/state'), 'review envelope must not name the Step 7 run artifacts');
    assert.ok(!envelope.promptFile.includes('.sdw/state'), 'review envelope must not name the Step 7 run artifacts');
    assert.ok(fs.existsSync(expectedPrompt), 'review envelope promptFile exists');
    assert.match(envelope.submitCommand, /sandbox promote/, 'review envelope submit command resumes promotion');
    assert.ok(envelope.submitCommand.includes(fx.runId), 'review envelope submit command names the run id');

    writePassingPromoteReviewReport(expectedReport);
    fs.writeFileSync(path.join(fx.dir, 'manual.txt'), 'manual tip move\n');
    execSync('git add manual.txt && git commit -qm "manual tip move"', { cwd: fx.dir });

    const second = runPromote(fx.dir, fx.runId);
    assert.equal(second.status, 5, second.output);
    assertPendingEvaluation(fx);
    assert.ok(!fs.existsSync(expectedReport), 'stale review report bound to the previous tip is discarded');

    writePassingPromoteReviewReport(expectedReport);
    const third = runPromote(fx.dir, fx.runId);
    assert.equal(third.status, 0, third.output);
    assertShipReadyMetadata(fx);
  } finally {
    removePromotableFixture(fx);
  }
});
});

// Spec 00119 round 5: the post-merge judge prompt (same builder as Step 5)
// promises split-judge completion from an uncapped diff beside the capped
// one. The sandbox producer must therefore emit promote-judge-uncapped
// diff.txt from prePromoteTip on truncated iterations (and delete/record
// none on non-truncated ones), in every judge mode, so the host can carve
// subsets from it and write a mechanically merged verdict.
function largePromoteSandboxSetup(cloneRoot) {
  fs.writeFileSync(path.join(cloneRoot, 'feature.txt'), 'AC1 head behaviour\n');
  fs.writeFileSync(path.join(cloneRoot, 'filler.txt'), 'filler line padding past the judge cap\n'.repeat(4000));
  fs.writeFileSync(path.join(cloneRoot, 'tail.txt'), 'AC2 tail behaviour beyond truncation\n');
  execSync('git add feature.txt filler.txt tail.txt && git commit -qm "large sandbox work"', { cwd: cloneRoot });
}

test('00448 consolidated sdw_sandbox group 10 (5 cases)', async (parent) => {
await parent.test('00119 round 5: truncated promote judge emits the uncapped diff, records it in envelope and facts, and a slice plus supplementary merge resumes to ship-ready', () => {
  const fx = createPromotableFixture({
    configOverrides: { scoring: { judgeMode: 'subagent', judgeCommand: null } },
    sandboxSetup: largePromoteSandboxSetup
  });
  try {
    const evalDir = promoteEvalDir(fx);
    const expectedUncapped = sandbox.normalizePath(path.join(evalDir, 'promote-judge-uncapped.diff.txt'));
    const expectedVerdict = path.join(evalDir, 'promote-judge.verdict.json');

    const first = runPromote(fx.dir, fx.runId);
    assert.equal(first.status, 5, first.output);
    const pending = assertPendingEvaluation(fx);

    const uncappedAbs = path.join(evalDir, 'promote-judge-uncapped.diff.txt');
    assert.ok(fs.existsSync(uncappedAbs), 'truncated promote iteration emits promote-judge-uncapped.diff.txt in evalDir');
    const uncappedText = fs.readFileSync(uncappedAbs, 'utf8');
    assert.ok(Buffer.byteLength(uncappedText, 'utf8') > scoreEvaluator.DIFF_BYTE_LIMIT, 'emitted uncapped diff exceeds the judge cap');
    assert.ok(uncappedText.includes('AC2 tail behaviour beyond truncation'), 'uncapped diff contains the tail beyond the cap');
    assert.ok(uncappedText.includes('diff --git a/tail.txt b/tail.txt'), 'uncapped diff carries the tail file section');

    const cappedText = fs.readFileSync(path.join(evalDir, 'promote-judge.diff.txt'), 'utf8');
    assert.ok(Buffer.byteLength(cappedText, 'utf8') <= scoreEvaluator.DIFF_BYTE_LIMIT + 100, 'capped promote diff stays at the cap plus the marker');
    assert.ok(!cappedText.includes('AC2 tail behaviour beyond truncation'), 'capped promote diff hides the beyond-cap tail');

    const prompt = fs.readFileSync(path.join(evalDir, 'promote-judge.prompt.md'), 'utf8');
    assert.ok(prompt.includes('promote-judge-uncapped.diff.txt'), 'promote prompt promises the promote-eval uncapped artifact it emitted');
    assert.ok(prompt.includes('git diff <prePromoteTip>'), 'promote prompt regeneration fallback names prePromoteTip');
    assert.ok(!prompt.includes('step-5-judge-uncapped.diff.txt'), 'promote prompt never promises the Step 5 uncapped artifact');

    const envelope = JSON.parse(fs.readFileSync(path.join(evalDir, 'promote-judge.envelope.json'), 'utf8'));
    assert.equal(envelope.judgeUncappedDiffPath, expectedUncapped, 'promote judge envelope records the uncapped diff path');
    assert.equal(pending.promotionJudge.judgeUncappedDiffPath, expectedUncapped, 'pending promotion judge facts record the uncapped diff path');
    assert.equal(pending.promotion.judge.judgeUncappedDiffPath, expectedUncapped, 'recorded promotion judge carries the uncapped diff path');

    // Host split-judge completion against the emitted artifact: slice the
    // full-coverage primary verdict to the visible head, carve the tail
    // subset from the promote uncapped diff with the deterministic emitter,
    // and merge mechanically with provenance.
    const primaryFull = {
      score: 5,
      notes: 'primary judge on the truncated promote diff',
      qualitativeFindings: { quality: 'sound head' },
      verdicts: [
        { id: 'AC1', verdict: 'verified', evidence: 'feature.txt:1 head evidence' },
        { id: 'AC2', verdict: 'failed', evidence: 'AC2 behaviour is not visible in the truncated diff' }
      ]
    };
    const sliced = scoreEvaluator.sliceVerdictToIds(primaryFull, ['AC1']);
    assert.equal(sliced.valid, true, `primary slice succeeds (errors: ${(sliced.errors || []).join('; ')})`);
    const scoreScript = path.resolve(__dirname, '../skills/sdw-run/scripts/score_evaluator.cjs');
    const subsetRun = spawnSync(process.execPath, [
      scoreScript, 'subset',
      '--spec', path.join(fx.dir, '.sdw', 'specs', '00001-demo.md'),
      '--uncapped', uncappedAbs,
      '--label', 'supp-a', '--ids', 'AC2', '--files', 'tail.txt',
      '--out-dir', evalDir
    ], { encoding: 'utf8' });
    assert.equal(subsetRun.status, 0, `subset carve from the promote uncapped diff exits 0 (stderr: ${subsetRun.stderr || ''})`);
    const subsetDiffText = fs.readFileSync(path.join(evalDir, 'step-5-judge-subset-supp-a.diff.txt'), 'utf8');
    assert.ok(subsetDiffText.includes('AC2 tail behaviour beyond truncation'), 'carved subset diff carries the tail the primary judge could not see');
    const suppVerdict = {
      score: 10,
      notes: 'split-judge subset supp-a: tail criterion from the subset diff',
      qualitativeFindings: { quality: 'sound tail' },
      verdicts: [{ id: 'AC2', verdict: 'verified', evidence: 'tail.txt:1 tail evidence' }]
    };
    fs.writeFileSync(path.join(evalDir, 'step-5-judge-subset-supp-a.verdict.json'), JSON.stringify(suppVerdict, null, 2) + '\n');
    const merged = scoreEvaluator.mergeSplitVerdicts([sliced.data, suppVerdict], {
      acs: [
        { id: 'AC1', text: 'The system shall land the sandbox work on the feature branch.' },
        { id: 'AC2', text: 'The system shall evaluate the merged result before ship-ready.' }
      ],
      visibleDiffs: [cappedText, subsetDiffText],
      uncappedDiffText: uncappedText
    });
    assert.equal(merged.valid, true, `sliced primary plus supplementary subset merges (errors: ${(merged.errors || []).join('; ')})`);
    assert.equal(merged.data.score, 10, 'merged promote split derives exactly 10');
    fs.writeFileSync(expectedVerdict, JSON.stringify(merged.data, null, 2) + '\n');

    const second = runPromote(fx.dir, fx.runId);
    assert.equal(second.status, 0, second.output);
    const meta = assertShipReadyMetadata(fx);
    assert.equal(meta.promotionJudge.judgeUncappedDiffPath, expectedUncapped, 'ship-ready promotion judge facts keep the uncapped diff path');
    assert.equal(meta.promotionJudge.judge.diffTruncated, true, 'ship-ready promotion judge records the truncated capture');
    assert.ok(fs.existsSync(uncappedAbs), 'uncapped artifact remains beside the capped promote diff after ship-ready');
  } finally {
    removePromotableFixture(fx);
  }
});

await parent.test('00119 round 5: non-truncated promote judge deletes a stale uncapped artifact and advertises none in envelope or facts', () => {
  const fx = createPromotableFixture({ configOverrides: { scoring: { judgeMode: 'subagent', judgeCommand: null } } });
  try {
    const evalDir = promoteEvalDir(fx);
    fs.mkdirSync(evalDir, { recursive: true });
    const uncappedAbs = path.join(evalDir, 'promote-judge-uncapped.diff.txt');
    fs.writeFileSync(uncappedAbs, 'stale uncapped diff from an earlier truncated iteration\n');

    const first = runPromote(fx.dir, fx.runId);
    assert.equal(first.status, 5, first.output);
    assertPendingEvaluation(fx);
    assert.ok(!fs.existsSync(uncappedAbs), 'non-truncated iteration deletes the stale uncapped artifact');
    const envelope = JSON.parse(fs.readFileSync(path.join(evalDir, 'promote-judge.envelope.json'), 'utf8'));
    assert.ok(!('judgeUncappedDiffPath' in envelope), 'non-truncated envelope advertises no uncapped diff path');
    const prompt = fs.readFileSync(path.join(evalDir, 'promote-judge.prompt.md'), 'utf8');
    assert.ok(!prompt.includes('promote-judge-uncapped.diff.txt'), 'non-truncated prompt promises no uncapped artifact');
    const pending = readPromoteMetadata(fx);
    assert.ok(!('judgeUncappedDiffPath' in (pending.promotionJudge || {})), 'non-truncated awaiting facts record no uncapped path');

    writePassingPromoteVerdict(path.join(evalDir, 'promote-judge.verdict.json'));
    const second = runPromote(fx.dir, fx.runId);
    assert.equal(second.status, 0, second.output);
    const meta = assertShipReadyMetadata(fx);
    assert.ok(!fs.existsSync(uncappedAbs), 'no uncapped artifact exists after the non-truncated ship-ready run');
    assert.ok(!('judgeUncappedDiffPath' in (meta.promotionJudge || {})), 'ship-ready judge facts record no uncapped path');
    assert.equal(meta.promotionJudge.judge.diffTruncated, false, 'ship-ready judge facts record the non-truncated capture');
  } finally {
    removePromotableFixture(fx);
  }
});

await parent.test('00119 round 5: command-mode truncated promote judge records the uncapped artifact emitted beside the capped diff', () => {
  const fx = createPromotableFixture({ sandboxSetup: largePromoteSandboxSetup });
  try {
    const evalDir = promoteEvalDir(fx);
    const expectedUncapped = sandbox.normalizePath(path.join(evalDir, 'promote-judge-uncapped.diff.txt'));
    const result = runPromote(fx.dir, fx.runId);
    assert.equal(result.status, 0, result.output);
    const meta = assertShipReadyMetadata(fx);
    const uncappedAbs = path.join(evalDir, 'promote-judge-uncapped.diff.txt');
    assert.ok(fs.existsSync(uncappedAbs), 'command-mode truncated iteration emits the uncapped artifact before the judge runs');
    assert.ok(fs.readFileSync(uncappedAbs, 'utf8').includes('AC2 tail behaviour beyond truncation'), 'command-mode uncapped artifact contains the beyond-cap tail');
    assert.ok(!fs.readFileSync(path.join(evalDir, 'promote-judge.diff.txt'), 'utf8').includes('AC2 tail behaviour beyond truncation'), 'command-mode capped diff hides the beyond-cap tail');
    assert.equal(meta.promotionJudge.judgeUncappedDiffPath, expectedUncapped, 'command-mode judge facts record the uncapped diff path');
    assert.equal(meta.promotionJudge.judge.diffTruncated, true, 'command-mode judge facts record the truncated capture');
  } finally {
    removePromotableFixture(fx);
  }
});

await parent.test('00093 CR-004: promote dry-run plans the Step 4 default gates when requiredBuild/runAllTests set no explicit command', () => {
  const fx = createPromotableFixture({ configOverrides: { requiredBuild: true, runAllTests: true, verification: { buildCommand: null, testCommand: null } } });
  try {
    const result = runPromote(fx.dir, fx.runId, ['--dry-run']);
    assert.equal(result.status, 0, result.output);
    assert.match(result.output, /build: npm run build/, 'dry-run plans the default build gate');
    assert.match(result.output, /test: npm test/, 'dry-run plans the default test gate');
  } finally {
    removePromotableFixture(fx);
  }
});

await parent.test('00093 CR-004: post-merge gates honour runAllTests with the default npm test command', () => {
  const fx = createPromotableFixture({ configOverrides: { runAllTests: true, verification: { buildCommand: null, testCommand: null } } });
  try {
    const result = runPromote(fx.dir, fx.runId);
    assert.notEqual(result.status, 0, result.output);
    assert.match(result.output, /gate "test" failed/, 'the default test gate runs post-merge and fails without a package.json');
    assertPendingEvaluation(fx);
  } finally {
    removePromotableFixture(fx);
  }
});
});

// --- Spec 00093 AC18: sandbox fence wrapping of every dispatch prompt ---

function assertSandboxFence(text, fx, label) {
  const cloneRoot = sandbox.normalizePath(fx.meta.absoluteRoot);
  const sourceRoot = sandbox.normalizePath(fx.dir);
  assert.ok(text.includes(cloneRoot), `${label} names the absolute clone root`);
  assert.match(text, /exclusive/i, `${label} names the clone root as exclusive`);
  assert.match(text, /working director/i, `${label} names the clone root as the working directory`);
  assert.ok(text.includes(sourceRoot), `${label} names the source workspace`);
  assert.match(text, /never write|do not write|must not write|forbidden/i, `${label} prohibits writes to the source workspace`);
  assert.match(text, /node_modules/, `${label} names the linked node_modules entry`);
  assert.match(text, /(read-only|never write|do not write|prohibit)[^\n]{0,120}node_modules|node_modules[^\n]{0,120}(read-only|never write|do not write|prohibit)/i, `${label} forbids writes through the node_modules junction`);
  assert.match(text, /outside (the )?(fence|clone|root)|OS|home director|operating system/i, `${label} prohibits writes outside the fence`);
  return text.indexOf(cloneRoot);
}

test('00448 consolidated sdw_sandbox group 9 (5 cases)', async (parent) => {
await parent.test('00093 AC18: the sandbox task prompt opens with the fence block; the non-sandbox prompt carries none', () => {
  const fx = createPromoteFixture();
  try {
    const rendered = implementationRunner.renderTaskPrompt({
      targetRoot: fx.meta.absoluteRoot,
      specSlug: PROMOTE_SLUG,
      runId: 'run-fence-task',
      task: { id: 'task-1', title: 'Core', coveredAcs: ['AC1'] },
      specAcs: [{ id: 'AC1', text: 'The system shall work.' }],
      absolutePaths: true
    });
    const prompt = fs.readFileSync(rendered.promptFileAbs, 'utf8');
    assertSandboxFence(prompt, fx, 'task prompt');
    const fenceIndex = prompt.search(/exclusive/i);
    assert.ok(fenceIndex >= 0 && fenceIndex < prompt.indexOf('## Description'), 'fence block appears before the task instructions');
    assert.ok(fenceIndex < prompt.indexOf('## Assigned Acceptance Criteria'), 'fence block appears before the assigned criteria');

    const relative = implementationRunner.renderTaskPrompt({
      targetRoot: fx.meta.absoluteRoot,
      specSlug: PROMOTE_SLUG,
      runId: 'run-fence-task-rel',
      task: { id: 'task-1', title: 'Core', coveredAcs: ['AC1'] },
      specAcs: [{ id: 'AC1', text: 'The system shall work.' }]
    });
    const relPrompt = fs.readFileSync(relative.promptFileAbs, 'utf8');
    assert.doesNotMatch(relPrompt, /exclusive write/i, 'non-sandbox prompt carries no sandbox fence');
    assert.ok(!relPrompt.includes(sandbox.normalizePath(fx.meta.absoluteRoot)), 'non-sandbox prompt does not name the clone root');
  } finally {
    removePromoteFixture(fx);
  }
});

await parent.test('00093 AC18: the sandbox judge prompt carries the fence block; the non-sandbox judge prompt carries none', () => {
  const fx = createPromoteFixture();
  try {
    const diff = { files: ['feature.txt'], bytes: 12, text: '+sandbox work\n', truncated: false };
    const acs = [{ id: 'AC1', text: 'The system shall work.' }];
    const bundled = scoreEvaluator.buildJudgePrompt({
      slug: PROMOTE_SLUG,
      acs,
      diff,
      sandboxRoot: fx.meta.absoluteRoot,
      fenceRoot: fx.meta.absoluteRoot,
      sourceRoot: fx.dir
    });
    assertSandboxFence(bundled.prompt, fx, 'judge prompt');
    assert.ok(bundled.prompt.search(/exclusive/i) < bundled.prompt.indexOf('## Acceptance criteria'), 'fence appears before the judge task content');

    const plain = scoreEvaluator.buildJudgePrompt({ slug: PROMOTE_SLUG, acs, diff });
    assert.doesNotMatch(plain.prompt, /exclusive write/i, 'non-sandbox judge prompt carries no fence');
    assert.ok(!plain.prompt.includes(sandbox.normalizePath(fx.meta.absoluteRoot)));
  } finally {
    removePromoteFixture(fx);
  }
});

await parent.test('00093 AC18: the sandbox reviewer prompt carries the fence block; the non-sandbox reviewer prompt carries none', () => {
  const fx = createPromoteFixture();
  try {
    const base = {
      slug: PROMOTE_SLUG,
      runId: fx.runId,
      diff: { files: ['feature.txt'], bytes: 12, text: '+sandbox work\n' },
      touchedFiles: ['feature.txt'],
      acs: [{ id: 'AC1', text: 'The system shall work.' }]
    };
    const sandboxed = reviewEvaluator.buildReviewerPrompt({
      ...base,
      sandboxRoot: fx.meta.absoluteRoot,
      fenceRoot: fx.meta.absoluteRoot,
      sourceRoot: fx.dir
    });
    assertSandboxFence(sandboxed, fx, 'reviewer prompt');
    assert.ok(sandboxed.search(/exclusive/i) < sandboxed.indexOf('## Code Diff'), 'fence appears before the review brief body');

    const plain = reviewEvaluator.buildReviewerPrompt(base);
    assert.doesNotMatch(plain, /exclusive write/i, 'non-sandbox reviewer prompt carries no fence');
    assert.ok(!plain.includes(sandbox.normalizePath(fx.meta.absoluteRoot)));
  } finally {
    removePromoteFixture(fx);
  }
});

await parent.test('00093 AC18: the sandbox fixer prompt carries the fence block; the non-sandbox fixer prompt carries none', () => {
  const fx = createPromoteFixture();
  try {
    const base = {
      slug: PROMOTE_SLUG,
      runId: fx.runId,
      findings: [{ id: 'CR-001', defectClass: 'correctness', severity: 'critical', file: 'feature.txt', line: 1, evidence: 'bad line', otherLocations: [] }],
      targetFiles: ['feature.txt']
    };
    const sandboxed = reviewEvaluator.buildFixerPrompt({
      ...base,
      sandboxRoot: fx.meta.absoluteRoot,
      fenceRoot: fx.meta.absoluteRoot,
      sourceRoot: fx.dir
    });
    assertSandboxFence(sandboxed, fx, 'fixer prompt');

    const plain = reviewEvaluator.buildFixerPrompt(base);
    assert.doesNotMatch(plain, /exclusive write/i, 'non-sandbox fixer prompt carries no sandbox fence');
    assert.ok(!plain.includes(sandbox.normalizePath(fx.meta.absoluteRoot)));
  } finally {
    removePromoteFixture(fx);
  }
});

await parent.test('00093 AC18: sandbox dispatch envelopes repeat the fence (exclusive root plus working directory)', () => {
  const fx = createPromoteFixture();
  try {
    const cloneRoot = sandbox.normalizePath(fx.meta.absoluteRoot);
    const sandboxOptions = {
      sandboxRoot: fx.meta.absoluteRoot,
      fenceRoot: fx.meta.absoluteRoot,
      sourceRoot: fx.dir
    };
    const judgeEnvelope = scoreEvaluator.buildJudgeEnvelope({
      slug: PROMOTE_SLUG,
      runId: fx.runId,
      targetRoot: fx.meta.absoluteRoot,
      ...sandboxOptions
    });
    const reviewerEnvelope = reviewEvaluator.buildReviewerEnvelope({
      slug: PROMOTE_SLUG,
      runId: fx.runId,
      targetRoot: fx.meta.absoluteRoot,
      ...sandboxOptions
    });
    const fixerEnvelope = reviewEvaluator.buildFixerEnvelope({
      slug: PROMOTE_SLUG,
      runId: fx.runId,
      targetRoot: fx.meta.absoluteRoot,
      findings: [{ id: 'CR-001', file: 'feature.txt', otherLocations: [] }],
      ...sandboxOptions
    });
    for (const [label, envelope] of [['judge', judgeEnvelope], ['reviewer', reviewerEnvelope], ['fixer', fixerEnvelope]]) {
      const serialized = JSON.stringify(envelope);
      assert.ok(serialized.includes(cloneRoot), `${label} envelope names the absolute clone root`);
      assert.match(serialized, /exclusive|fence/i, `${label} envelope repeats the fence`);
      assert.match(serialized, /working|root|cwd/i, `${label} envelope carries the working directory contract`);
    }
    // Non-sandbox target: the fixture source root carries no sandbox marker,
    // so neither fence fields nor a --root flag may appear (spec 00094
    // marker detection would otherwise treat the clone target as sandbox).
    const plainJudge = JSON.stringify(scoreEvaluator.buildJudgeEnvelope({
      slug: PROMOTE_SLUG, runId: fx.runId, targetRoot: fx.dir
    }));
    assert.ok(!plainJudge.includes(cloneRoot), 'non-sandbox judge envelope carries no fence root');
  } finally {
    removePromoteFixture(fx);
  }
});
});

// --- Spec 00093 AC19: sandbox-mode evidence fence-escape rejection ---

function linkCloneNodeModules(fx) {
  const realPkg = path.join(fx.dir, 'node_modules', 'pkg');
  fs.mkdirSync(realPkg, { recursive: true });
  fs.writeFileSync(path.join(realPkg, 'index.js'), 'module.exports = 1;\n');
  const cloneModules = path.join(fx.meta.absoluteRoot, 'node_modules');
  if (fs.existsSync(cloneModules)) fs.rmSync(cloneModules, { recursive: true, force: true });
  fs.symlinkSync(path.join(fx.dir, 'node_modules'), cloneModules, process.platform === 'win32' ? 'junction' : 'dir');
}

function sandboxEvidenceOptions(fx) {
  return {
    expectedTaskId: 'task-1',
    specAcs: [{ id: 'AC1', text: 'The system shall work.' }],
    projectRoot: fx.meta.absoluteRoot,
    sandboxRoot: fx.meta.absoluteRoot,
    fenceRoot: fx.meta.absoluteRoot
  };
}

function sandboxEvidence(filesChanged) {
  return {
    taskId: 'task-1',
    status: 'success',
    acIds: ['AC1'],
    filesChanged,
    tests: [],
    summary: 'sandbox task evidence'
  };
}

test('00093 AC19: sandbox-mode evidence validation rejects paths escaping the clone fence and accepts in-fence paths', () => {
  const fx = createPromoteFixture();
  try {
    linkCloneNodeModules(fx);
    fs.writeFileSync(path.join(fx.dir, 'outside.txt'), 'outside\n');
    fs.writeFileSync(path.join(fx.meta.absoluteRoot, 'inside.txt'), 'inside\n');
    const cloneRoot = fx.meta.absoluteRoot;
    const escapingCases = [
      { label: 'parent traversal', changedPath: '../outside.txt', needle: '../outside.txt' },
      { label: 'absolute path in the real source workspace', changedPath: path.join(fx.dir, 'outside.txt'), needle: 'outside.txt' },
      { label: 'path through the linked node_modules junction', changedPath: 'node_modules/pkg/index.js', needle: 'node_modules/pkg/index.js' },
      { label: 'absolute path through the linked node_modules junction', changedPath: path.join(cloneRoot, 'node_modules', 'pkg', 'index.js'), needle: 'node_modules' }
    ];
    for (const testCase of escapingCases) {
      const result = evidenceValidator.validateEvidence(
        sandboxEvidence([testCase.changedPath]),
        sandboxEvidenceOptions(fx)
      );
      assert.equal(result.valid, false, `${testCase.label} must be rejected: ${JSON.stringify(result.errors)}`);
      assert.ok(result.errors.join('\n').includes(testCase.needle), `${testCase.label} rejection names the escaping path: ${result.errors.join('; ')}`);
      assert.equal(result.data, null, `${testCase.label} evidence data is withheld`);
    }
    const inside = evidenceValidator.validateEvidence(sandboxEvidence(['inside.txt']), sandboxEvidenceOptions(fx));
    assert.equal(inside.valid, true, `in-fence path stays valid: ${inside.errors.join('; ')}`);
  } finally {
    removePromoteFixture(fx);
  }
});

function finishCapturingOutput(options) {
  const messages = [];
  const originalError = console.error;
  const originalLog = console.log;
  console.error = (...args) => messages.push(args.join(' '));
  console.log = (...args) => messages.push(args.join(' '));
  try {
    return { code: sdwRun.cmdTaskFinish(options), output: messages.join('\n') };
  } finally {
    console.error = originalError;
    console.log = originalLog;
  }
}

test('00093 AC19: task finish in a sandbox rejects junction-escaping evidence and creates no checkpoint commit', () => {
  const fx = createPromoteFixture();
  try {
    linkCloneNodeModules(fx);
    const cloneRoot = fx.meta.absoluteRoot;
    fs.writeFileSync(path.join(cloneRoot, '.sdw', 'specs', '00001-demo.md'), PROMOTE_SPEC_CONTENT);
    const state = {
      runId: fx.runId,
      specSlug: PROMOTE_SLUG,
      specPath: '.sdw/specs/00001-demo.md',
      status: 'in_progress',
      totalSteps: 8,
      baseCommit: fx.meta.baseCommit,
      branching: { featureBranch: `sdw-sandbox/${fx.runId}` },
      dagTasks: [{ id: 'task-1', title: 'Core', coveredAcs: ['AC1'] }],
      steps: {
        4: {
          name: 'implementation',
          status: 'awaiting_implementation',
          tasks: {},
          dispatch: { activeTaskId: 'task-1', sequence: 1, dispatchedAt: new Date().toISOString(), abandonments: [] }
        }
      }
    };
    const stateDir = path.join(cloneRoot, '.sdw', 'state');
    fs.mkdirSync(stateDir, { recursive: true });
    fs.writeFileSync(path.join(stateDir, `${fx.runId}.state.json`), JSON.stringify(state, null, 2));
    const evidencePath = path.join(cloneRoot, 'task-1.evidence.json');
    fs.writeFileSync(evidencePath, JSON.stringify(sandboxEvidence(['node_modules/pkg/index.js']), null, 2));
    const headBefore = gitOut(cloneRoot, ['rev-parse', 'HEAD']);

    const result = finishCapturingOutput({ root: cloneRoot, runId: fx.runId, taskId: 'task-1', evidencePath });
    assert.notEqual(result.code, 0, 'escaping evidence exits non-zero');
    assert.ok(result.output.includes('node_modules/pkg/index.js'), `rejection names the escaping path: ${result.output}`);
    assert.equal(gitOut(cloneRoot, ['rev-parse', 'HEAD']), headBefore, 'no checkpoint commit was created');
    assert.equal(gitOut(cloneRoot, ['tag', '--list', 'sdw-checkpoint-*']), '', 'no checkpoint tag was created');
    const recorded = stateManager.loadRunState(cloneRoot, fx.runId);
    const taskRecord = recorded.steps[4].tasks['task-1'];
    assert.ok(!taskRecord || taskRecord.status !== 'completed', 'the escaping task is not accepted');
  } finally {
    removePromoteFixture(fx);
  }
});

// --- Spec 00098: sandbox multi-promote coordinator (AC1-AC3, TDD red) ---

function multiGateScriptBody(markerFiles, failOnRun) {
  return `'use strict';
const fs = require('fs');
const path = require('path');
const MARKERS = ${JSON.stringify(markerFiles)};
const present = MARKERS.filter((marker) => fs.existsSync(path.join(process.cwd(), marker)));
try { fs.appendFileSync(path.join(__dirname, 'gate-order.txt'), present.join(',') + '\\n'); } catch (e) {}
let invocation = 1;
try {
  invocation = fs.readFileSync(path.join(__dirname, 'gate-invoked.txt'), 'utf8').split('\\n').filter((line) => line === 'ran').length + 1;
} catch (e) {}
try { fs.appendFileSync(path.join(__dirname, 'gate-invoked.txt'), 'ran\\n'); } catch (e) {}
const FAIL_ON = ${failOnRun || 0};
if (FAIL_ON && invocation === FAIL_ON) {
  console.error('verification gate test failed: intentional multi-promote gate failure');
  process.exit(1);
}
process.exit(0);
`;
}

function multiJudgeScriptBody(markerFiles) {
  return `'use strict';
const fs = require('fs');
const path = require('path');
const MARKERS = ${JSON.stringify(markerFiles)};
const present = MARKERS.filter((marker) => fs.existsSync(path.join(process.cwd(), marker)));
try { fs.appendFileSync(path.join(__dirname, 'judge-order.txt'), present.join(',') + '\\n'); } catch (e) {}
function pick(candidates) {
  for (const candidate of candidates) {
    if (candidate && typeof candidate === 'string' && candidate.charAt(0) !== '{' && fs.existsSync(candidate)) return candidate;
  }
  return null;
}
const verdictFile = pick([process.argv[2], process.env.SDW_JUDGE_VERDICT]);
const criteriaFile = pick([process.argv[3], process.env.SDW_JUDGE_CRITERIA]);
const promptFile = pick([process.argv[4], process.env.SDW_JUDGE_PROMPT]);
let ids = [];
for (const source of [criteriaFile, promptFile]) {
  if (!source) continue;
  const text = fs.readFileSync(source, 'utf8');
  for (const match of text.matchAll(/^- (AC\\d+):/gm)) {
    if (!ids.includes(match[1])) ids.push(match[1]);
  }
  if (ids.length > 0) break;
}
if (ids.length === 0) ids = ['AC1'];
const verdict = {
  score: 10,
  verdicts: ids.map((id) => ({ id, verdict: 'verified', evidence: 'merged work' })),
  qualitativeFindings: { quality: 'sound', simplicity: 'simple', performance: 'fine' },
  notes: 'merged result satisfies every criterion'
};
if (verdictFile) fs.writeFileSync(verdictFile, JSON.stringify(verdict, null, 2) + '\\n', 'utf8');
`;
}

function multiReviewScriptBody(markerFiles) {
  return `'use strict';
const fs = require('fs');
const path = require('path');
const MARKERS = ${JSON.stringify(markerFiles)};
const present = MARKERS.filter((marker) => fs.existsSync(path.join(process.cwd(), marker)));
try { fs.appendFileSync(path.join(__dirname, 'review-order.txt'), present.join(',') + '\\n'); } catch (e) {}
process.exit(0);
`;
}

function mRun(suffix, slug, extra = {}) {
  return { runId: `run-00098-${suffix}`, slug, file: `work-${suffix}.txt`, ...extra };
}

function createMultiPromoteFixture(options = {}) {
  const dir = createRepo();
  const unique = `sdw-multi-promote-${process.pid}-${++promotableCounter}-${Date.now()}`;
  const sandboxRoot = path.join(os.tmpdir(), unique);
  const scriptsDir = fs.mkdtempSync(path.join(os.tmpdir(), `sdw-multi-scripts-${process.pid}-${promotableCounter}-`));
  try {
    const runsSpec = options.runs || [];
    const markerFiles = runsSpec.filter((run) => run.file).map((run) => run.file);
    const gateScript = writeScript(scriptsDir, 'gate.cjs', multiGateScriptBody(markerFiles, options.gateFailOnRun || 0));
    const judgeScript = writeScript(scriptsDir, 'judge.cjs', multiJudgeScriptBody(markerFiles));
    const reviewScript = writeScript(scriptsDir, 'review.cjs', multiReviewScriptBody(markerFiles));
    const config = {
      specsDir: '{projectRoot}/.sdw/specs',
      sandboxDir: `{temp}/${unique}`,
      scoreMin: 8,
      branching: { strategy: 'trunk', featurePrefix: 'feature/', workBranch: null },
      verification: { buildCommand: null, testCommand: `node "${gateScript}"` },
      scoring: {
        judgeMode: 'command',
        judgeCommand: `node "${judgeScript}" {verdictFile} {criteriaFile} {promptFile}`
      },
      codeReview: { mode: 'command', command: `node "${reviewScript}"`, maxIterations: 1 }
    };
    for (const slug of new Set(runsSpec.map((run) => run.slug))) {
      fs.writeFileSync(path.join(dir, '.sdw', 'specs', `${slug}.md`), PROMOTE_SPEC_CONTENT);
    }
    fs.writeFileSync(path.join(dir, '.sdw', 'config.json'), JSON.stringify(config, null, 2));
    execSync('git add -A && git commit -qm "multi-promote fixture config"', { cwd: dir });
    const runs = runsSpec.map((runSpec) => {
      const meta = sandbox.createSandbox({ sourceRoot: dir, runId: runSpec.runId, slug: runSpec.slug, sandboxDir: sandboxRoot });
      if (typeof runSpec.sandboxSetup === 'function') {
        runSpec.sandboxSetup(meta.absoluteRoot);
      } else if (runSpec.commitSandbox !== false) {
        fs.writeFileSync(path.join(meta.absoluteRoot, runSpec.file), `${runSpec.runId} work\n`);
        execSync(`git add ${runSpec.file} && git commit -qm "sandbox work ${runSpec.runId}"`, { cwd: meta.absoluteRoot });
      }
      const state = eligiblePromoteState(runSpec.runId);
      if (typeof runSpec.mutateState === 'function') runSpec.mutateState(state);
      const stateDir = path.join(meta.absoluteRoot, '.sdw', 'state');
      fs.mkdirSync(stateDir, { recursive: true });
      fs.writeFileSync(path.join(stateDir, `${runSpec.runId}.state.json`), JSON.stringify(state, null, 2));
      return {
        ...runSpec,
        featureBranch: `feature/${runSpec.slug}`,
        meta,
        sandboxTip: gitOut(meta.absoluteRoot, ['rev-parse', 'HEAD'])
      };
    });
    return { dir, sandboxRoot, scriptsDir, runs };
  } catch (err) {
    removeRepo(dir);
    removeRepo(sandboxRoot);
    removeRepo(scriptsDir);
    throw err;
  }
}

function removeMultiPromoteFixture(fx) {
  if (!fx) return;
  removeRepo(fx.dir);
  removeRepo(fx.sandboxRoot);
  removeRepo(fx.scriptsDir);
}

function runMultiPromote(dir, promoteArgs) {
  const proc = spawnSync(process.execPath, [SDW_RUN_CLI, 'sandbox', 'promote', ...promoteArgs, '--root', dir], {
    cwd: dir,
    encoding: 'utf8'
  });
  const stdout = proc.stdout || '';
  const stderr = proc.stderr || '';
  return { status: proc.status, stdout, stderr, output: `${stdout}\n${stderr}` };
}

function readOrderLines(scriptsDir, name) {
  const file = path.join(scriptsDir, name);
  if (!fs.existsSync(file)) return [];
  return fs.readFileSync(file, 'utf8').split(/\r?\n/).filter((line) => line.trim());
}

// Markers newly present at each invocation, in invocation order. Correct
// whether later feature branches stack on earlier ones or are recreated
// from the original branch between promotions.
function introducedMarkers(scriptsDir, name) {
  const seen = new Set();
  const introduced = [];
  for (const line of readOrderLines(scriptsDir, name)) {
    for (const marker of line.split(',').map((part) => part.trim()).filter(Boolean)) {
      if (!seen.has(marker)) {
        seen.add(marker);
        introduced.push(marker);
      }
    }
  }
  return introduced;
}

function assertMultiShipReady(fx, run) {
  const meta = sandbox.readMetadata(fx.dir, run.runId, fx.sandboxRoot);
  assert.ok(meta, `metadata exists for ${run.runId}`);
  assert.equal(meta.status, 'promoted', `run ${run.runId} must be promoted: ${JSON.stringify(meta)}`);
  assert.equal(meta.promoteStatus, 'ship-ready', `run ${run.runId} must be ship-ready`);
  assert.ok(meta.promotedAt, `run ${run.runId} records promotedAt`);
  assert.equal(meta.promotedFeatureBranch, run.featureBranch);
  assert.equal(meta.promotedCommit || meta.postMergeTip, gitOut(fx.dir, ['rev-parse', run.featureBranch]), `run ${run.runId} recorded tip equals its feature branch tip`);
  assert.ok(isAncestor(fx.dir, run.sandboxTip, run.featureBranch), `run ${run.runId} sandbox tip landed on ${run.featureBranch}`);
  assert.match(JSON.stringify(meta), /10/, `run ${run.runId} records the post-merge score`);
  assert.match(JSON.stringify(meta), /passed/, `run ${run.runId} records the post-merge gate results`);
  return meta;
}

function assertMultiNotPromoted(fx, run) {
  const meta = sandbox.readMetadata(fx.dir, run.runId, fx.sandboxRoot);
  assert.ok(meta, `metadata exists for ${run.runId}`);
  assert.ok(meta.status !== 'promoted' && meta.promoteStatus !== 'ship-ready', `run ${run.runId} must not be promoted: ${JSON.stringify(meta)}`);
  assert.equal(branchExists(fx.dir, run.featureBranch), false, `feature branch for ${run.runId} must not exist`);
}

test('00448 consolidated sdw_sandbox group 6 (6 cases)', async (parent) => {
await parent.test('00098 AC1: repeated --run-id promotes each sandbox sequentially in the order given', () => {
  const a = mRun('a', '00001-demo');
  const b = mRun('b', '00002-second');
  const fx = createMultiPromoteFixture({ runs: [a, b] });
  try {
    const [runA, runB] = fx.runs;
    const result = runMultiPromote(fx.dir, ['--run-id', runB.runId, '--run-id', runA.runId]);
    assert.equal(result.status, 0, result.output);
    assert.deepEqual(introducedMarkers(fx.scriptsDir, 'gate-order.txt'), ['work-b.txt', 'work-a.txt'], 'post-merge gates ran in the order the run ids were given');
    assert.ok(result.output.includes(runB.runId), 'output reports the first given run');
    assert.ok(result.output.includes(runA.runId), 'output reports the second given run');
    assertMultiShipReady(fx, runA);
    assertMultiShipReady(fx, runB);
    assert.match(gitOut(fx.dir, ['show', `${runA.featureBranch}:${runA.file}`]), /run-00098-a work/);
    assert.match(gitOut(fx.dir, ['show', `${runB.featureBranch}:${runB.file}`]), /run-00098-b work/);
  } finally {
    removeMultiPromoteFixture(fx);
  }
});

await parent.test('00098 AC1: one --run-ids list promotes each sandbox sequentially in the order given', () => {
  const a = mRun('a', '00001-demo');
  const b = mRun('b', '00002-second');
  const c = mRun('c', '00003-third');
  const fx = createMultiPromoteFixture({ runs: [a, b, c] });
  try {
    const [runA, runB, runC] = fx.runs;
    const result = runMultiPromote(fx.dir, ['--run-ids', `${runC.runId},${runA.runId},${runB.runId}`]);
    assert.equal(result.status, 0, result.output);
    assert.deepEqual(introducedMarkers(fx.scriptsDir, 'gate-order.txt'), ['work-c.txt', 'work-a.txt', 'work-b.txt'], 'post-merge gates ran in the order the run ids were given');
    assertMultiShipReady(fx, runA);
    assertMultiShipReady(fx, runB);
    assertMultiShipReady(fx, runC);
  } finally {
    removeMultiPromoteFixture(fx);
  }
});

await parent.test('00098 AC2: a refused promotion stops the sequence, keeps earlier promotions, attempts no later promotion, and exits non-zero', () => {
  const a = mRun('a', '00001-demo');
  const b = mRun('b', '00002-second', { mutateState: (state) => { state.status = 'paused'; } });
  const c = mRun('c', '00003-third');
  const fx = createMultiPromoteFixture({ runs: [a, b, c] });
  try {
    const [runA, runB, runC] = fx.runs;
    const result = runMultiPromote(fx.dir, ['--run-id', runA.runId, '--run-id', runB.runId, '--run-id', runC.runId]);
    assert.notEqual(result.status, 0, result.output);
    assert.ok(result.output.includes(runB.runId), 'output names the refused run');
    assert.match(result.output, /paused|not completed|incomplete/i, 'output names the refusal reason');
    assert.deepEqual(introducedMarkers(fx.scriptsDir, 'gate-order.txt'), ['work-a.txt'], 'only the first promotion reached post-merge evaluation');
    assertMultiShipReady(fx, runA);
    assertMultiNotPromoted(fx, runB);
    assertMultiNotPromoted(fx, runC);
    assert.equal(gitOut(runC.meta.absoluteRoot, ['rev-parse', 'HEAD']), runC.sandboxTip, 'later sandbox clone untouched');
  } finally {
    removeMultiPromoteFixture(fx);
  }
});

await parent.test('00098 AC2: a failed post-merge evaluation stops the sequence, keeps the earlier promotion, attempts no later promotion, and exits non-zero', () => {
  const a = mRun('a', '00001-demo');
  const b = mRun('b', '00002-second');
  const c = mRun('c', '00003-third');
  const fx = createMultiPromoteFixture({ runs: [a, b, c], gateFailOnRun: 2 });
  try {
    const [runA, runB, runC] = fx.runs;
    const result = runMultiPromote(fx.dir, ['--run-id', runA.runId, '--run-id', runB.runId, '--run-id', runC.runId]);
    assert.notEqual(result.status, 0, result.output);
    assert.match(result.output, /gate/i, 'output names the failed post-merge gate');
    assert.deepEqual(introducedMarkers(fx.scriptsDir, 'gate-order.txt'), ['work-a.txt', 'work-b.txt'], 'gates ran for the first two promotions only');
    assert.deepEqual(introducedMarkers(fx.scriptsDir, 'judge-order.txt'), ['work-a.txt'], 'judge did not run for the gate-failed promotion or any later run');
    assertMultiShipReady(fx, runA);
    const metaB = sandbox.readMetadata(fx.dir, runB.runId, fx.sandboxRoot);
    assert.equal(metaB.promoteStatus, 'pending-eval', `failed post-merge evaluation stays pending-eval: ${JSON.stringify(metaB)}`);
    assert.ok(metaB.status !== 'promoted', 'pending promotion is not marked promoted');
    assert.ok(branchExists(fx.dir, runB.featureBranch), 'the failed run merge stays on its feature branch');
    assert.ok(isAncestor(fx.dir, runB.sandboxTip, runB.featureBranch), 'the failed run merge was not reverted automatically');
    assertMultiNotPromoted(fx, runC);
    assert.equal(gitOut(runC.meta.absoluteRoot, ['rev-parse', 'HEAD']), runC.sandboxTip, 'later sandbox clone untouched');
  } finally {
    removeMultiPromoteFixture(fx);
  }
});

await parent.test('00098 AC2: a conflicting promotion stops the sequence, keeps the earlier promotion, attempts no later promotion, and exits non-zero', () => {
  const a = mRun('a', '00001-demo');
  const b = mRun('b', '00002-second', {
    sandboxSetup(cloneRoot) {
      fs.writeFileSync(path.join(cloneRoot, 'shared.txt'), 'sandbox line\n');
      execSync('git add shared.txt && git commit -qm "sandbox shared"', { cwd: cloneRoot });
    }
  });
  const c = mRun('c', '00003-third');
  const fx = createMultiPromoteFixture({ runs: [a, b, c] });
  try {
    const [runA, runB, runC] = fx.runs;
    const originalBranch = gitOut(fx.dir, ['rev-parse', '--abbrev-ref', 'HEAD']);
    execSync(`git switch -qc ${runB.featureBranch}`, { cwd: fx.dir });
    fs.writeFileSync(path.join(fx.dir, 'shared.txt'), 'feature line\n');
    execSync('git add shared.txt && git commit -qm "feature shared"', { cwd: fx.dir });
    const featureTipBefore = gitOut(fx.dir, ['rev-parse', 'HEAD']);
    execSync(`git switch -q ${originalBranch}`, { cwd: fx.dir });

    const result = runMultiPromote(fx.dir, ['--run-id', runA.runId, '--run-id', runB.runId, '--run-id', runC.runId]);
    assert.notEqual(result.status, 0, result.output);
    assert.ok(result.output.includes('shared.txt'), `output names the conflicting file: ${result.output}`);
    assert.deepEqual(introducedMarkers(fx.scriptsDir, 'gate-order.txt'), ['work-a.txt'], 'only the first promotion reached post-merge evaluation');
    assertMultiShipReady(fx, runA);
    assert.equal(gitOut(fx.dir, ['rev-parse', runB.featureBranch]), featureTipBefore, 'conflicting feature branch tip unchanged');
    assert.equal(fs.existsSync(path.join(fx.dir, '.git', 'MERGE_HEAD')), false, 'no merge left in progress');
    const metaB = sandbox.readMetadata(fx.dir, runB.runId, fx.sandboxRoot);
    assert.ok(metaB.status !== 'promoted' && metaB.promoteStatus !== 'ship-ready', 'conflicting run is not promoted');
    assertMultiNotPromoted(fx, runC);
    assert.equal(gitOut(runC.meta.absoluteRoot, ['rev-parse', 'HEAD']), runC.sandboxTip, 'later sandbox clone untouched');
  } finally {
    removeMultiPromoteFixture(fx);
  }
});

await parent.test('00098 AC3: single-sandbox eligibility checks and post-merge evaluation are reused for every run in a multi-promote', () => {
  const a = mRun('a', '00001-demo');
  const b = mRun('b', '00002-second');
  const c = mRun('c', '00003-third', { mutateState: (state) => { state.score = 5; state.scoreThreshold = 8; } });
  const fx = createMultiPromoteFixture({ runs: [a, b, c] });
  try {
    const [runA, runB, runC] = fx.runs;
    const result = runMultiPromote(fx.dir, ['--run-id', runA.runId, '--run-id', runB.runId, '--run-id', runC.runId]);
    assert.notEqual(result.status, 0, result.output);
    assert.deepEqual(introducedMarkers(fx.scriptsDir, 'gate-order.txt'), ['work-a.txt', 'work-b.txt'], 'post-merge gates re-ran for every promoted run');
    assert.deepEqual(introducedMarkers(fx.scriptsDir, 'judge-order.txt'), ['work-a.txt', 'work-b.txt'], 'post-merge judge re-ran for every promoted run');
    assert.deepEqual(introducedMarkers(fx.scriptsDir, 'review-order.txt'), ['work-a.txt', 'work-b.txt'], 'post-merge review re-ran for every promoted run');
    assertMultiShipReady(fx, runA);
    assertMultiShipReady(fx, runB);
    assert.ok(result.output.includes(runC.runId), 'output names the ineligible run');
    assert.match(result.output, /score/i, 'output names the score eligibility refusal');
    assert.match(result.output, /5/, 'output names the score');
    assert.match(result.output, /8/, 'output names the threshold');
    assertMultiNotPromoted(fx, runC);
    assert.equal(gitOut(runC.meta.absoluteRoot, ['rev-parse', 'HEAD']), runC.sandboxTip, 'ineligible sandbox clone untouched');
  } finally {
    removeMultiPromoteFixture(fx);
  }
});
});

// --- Spec 00098: sandbox multi-promote dry-run and outcome reporting (AC4-AC5) ---

function countOccurrences(text, needle) {
  return text.split(needle).length - 1;
}

function cloneJson(value) {
  return JSON.parse(JSON.stringify(value));
}

function multiMetadataSnapshot(fx) {
  const snapshot = {};
  for (const run of fx.runs) {
    snapshot[run.runId] = cloneJson(sandbox.readMetadata(fx.dir, run.runId, fx.sandboxRoot));
  }
  return snapshot;
}

function assertOutcomeLine(result, run, statusPattern, label) {
  const line = (result.output || '').split(/\r?\n/).find((candidate) => (
    candidate.includes(run.runId)
    && candidate.includes(run.featureBranch)
    && statusPattern.test(candidate)
  ));
  assert.ok(line, `${label}: expected one outcome line naming run "${run.runId}", feature branch "${run.featureBranch}", and status ${statusPattern}; output:\n${result.output}`);
  return line;
}

function assertMultiDryRunMutatedNothing(fx, before, cloneHeadsBefore, clonePorcelainBefore) {
  assert.deepEqual(promoteSnapshot(fx.dir), before, 'dry run mutated the real workspace');
  for (const run of fx.runs) {
    assert.equal(branchExists(fx.dir, run.featureBranch), false, `dry run created feature branch ${run.featureBranch}`);
    assert.equal(branchExists(fx.dir, `sdw-sandbox/${run.runId}`), false, `dry run fetched sandbox branch for ${run.runId}`);
    assert.equal(gitOut(run.meta.absoluteRoot, ['rev-parse', 'HEAD']), cloneHeadsBefore[run.runId], `dry run mutated clone HEAD for ${run.runId}`);
    assert.equal(gitOut(run.meta.absoluteRoot, ['status', '--porcelain']), clonePorcelainBefore[run.runId], `dry run mutated clone for ${run.runId}`);
  }
}

test('00448 consolidated sdw_sandbox group 5 (8 cases)', async (parent) => {
await parent.test('00098 AC4: repeated --run-id --dry-run prints a promotion plan for every run and merges nothing', () => {
  const a = mRun('a', '00001-demo');
  const b = mRun('b', '00002-second');
  const fx = createMultiPromoteFixture({ runs: [a, b] });
  try {
    const [runA, runB] = fx.runs;
    const before = promoteSnapshot(fx.dir);
    const metadataBefore = multiMetadataSnapshot(fx);
    const cloneHeadsBefore = Object.fromEntries(fx.runs.map((run) => [run.runId, gitOut(run.meta.absoluteRoot, ['rev-parse', 'HEAD'])]));
    const clonePorcelainBefore = Object.fromEntries(fx.runs.map((run) => [run.runId, gitOut(run.meta.absoluteRoot, ['status', '--porcelain'])]));

    const result = runMultiPromote(fx.dir, ['--run-id', runA.runId, '--run-id', runB.runId, '--dry-run']);
    assert.equal(result.status, 0, result.output);
    assert.equal(countOccurrences(result.output, 'Dry-run promotion plan for run'), 2, `expected one dry-run plan per run:\n${result.output}`);
    for (const run of fx.runs) {
      assert.ok(result.output.includes(`Dry-run promotion plan for run "${run.runId}"`), `plan header for ${run.runId}:\n${result.output}`);
      assert.ok(result.output.includes(sandbox.normalizePath(run.meta.absoluteRoot)), `plan for ${run.runId} names its clone root`);
      assert.ok(result.output.includes(run.featureBranch), `plan for ${run.runId} names its feature branch`);
      assert.ok(result.output.includes(run.file), `plan for ${run.runId} lists its changed file`);
      assert.ok(result.output.includes(`sandbox work ${run.runId}`), `plan for ${run.runId} lists its sandbox commit`);
      assert.match(result.output, /merge mode/i, `plan for ${run.runId} names the merge mode`);
    }
    assertMultiDryRunMutatedNothing(fx, before, cloneHeadsBefore, clonePorcelainBefore);
    assert.deepEqual(multiMetadataSnapshot(fx), metadataBefore, 'dry run mutated sandbox metadata');
    assert.deepEqual(readOrderLines(fx.scriptsDir, 'gate-order.txt'), [], 'dry run ran a post-merge gate');
    assert.deepEqual(readOrderLines(fx.scriptsDir, 'judge-order.txt'), [], 'dry run ran the post-merge judge');
    assert.deepEqual(readOrderLines(fx.scriptsDir, 'review-order.txt'), [], 'dry run ran the post-merge review');
  } finally {
    removeMultiPromoteFixture(fx);
  }
});

await parent.test('00098 AC4: one --run-ids --dry-run prints a promotion plan for every given run in order and merges nothing', () => {
  const a = mRun('a', '00001-demo');
  const b = mRun('b', '00002-second');
  const c = mRun('c', '00003-third');
  const fx = createMultiPromoteFixture({ runs: [a, b, c] });
  try {
    const [runA, runB, runC] = fx.runs;
    const before = promoteSnapshot(fx.dir);
    const cloneHeadsBefore = Object.fromEntries(fx.runs.map((run) => [run.runId, gitOut(run.meta.absoluteRoot, ['rev-parse', 'HEAD'])]));
    const clonePorcelainBefore = Object.fromEntries(fx.runs.map((run) => [run.runId, gitOut(run.meta.absoluteRoot, ['status', '--porcelain'])]));
    const givenOrder = [runC, runA, runB];

    const result = runMultiPromote(fx.dir, ['--run-ids', givenOrder.map((run) => run.runId).join(','), '--dry-run']);
    assert.equal(result.status, 0, result.output);
    assert.equal(countOccurrences(result.output, 'Dry-run promotion plan for run'), 3, `expected one dry-run plan per given run:\n${result.output}`);
    const planIndexes = givenOrder.map((run) => result.output.indexOf(`Dry-run promotion plan for run "${run.runId}"`));
    for (const run of givenOrder) {
      assert.ok(result.output.includes(`Dry-run promotion plan for run "${run.runId}"`), `plan header for ${run.runId}:\n${result.output}`);
      assert.ok(result.output.includes(run.featureBranch), `plan for ${run.runId} names its feature branch`);
      assert.ok(result.output.includes(run.file), `plan for ${run.runId} lists its changed file`);
    }
    assert.ok(planIndexes.every((index) => index >= 0), 'every given run has a plan');
    assert.ok(planIndexes[0] < planIndexes[1] && planIndexes[1] < planIndexes[2], `plans are printed in the order given: ${planIndexes.join(', ')}`);
    assertMultiDryRunMutatedNothing(fx, before, cloneHeadsBefore, clonePorcelainBefore);
  } finally {
    removeMultiPromoteFixture(fx);
  }
});

await parent.test('00098 CR-001: --dry-run with a refused first run prints a plan/outcome for every given run, merges nothing, and exits non-zero', () => {
  const a = mRun('a', '00001-demo', { mutateState: (state) => { state.status = 'paused'; } });
  const b = mRun('b', '00002-second');
  const fx = createMultiPromoteFixture({ runs: [a, b] });
  try {
    const [runA, runB] = fx.runs;
    const before = promoteSnapshot(fx.dir);
    const metadataBefore = multiMetadataSnapshot(fx);
    const cloneHeadsBefore = Object.fromEntries(fx.runs.map((run) => [run.runId, gitOut(run.meta.absoluteRoot, ['rev-parse', 'HEAD'])]));
    const clonePorcelainBefore = Object.fromEntries(fx.runs.map((run) => [run.runId, gitOut(run.meta.absoluteRoot, ['status', '--porcelain'])]));

    const result = runMultiPromote(fx.dir, ['--run-id', runA.runId, '--run-id', runB.runId, '--dry-run']);
    assert.notEqual(result.status, 0, `dry-run with a refused run must exit non-zero:\n${result.output}`);
    assert.equal(countOccurrences(result.output, 'Dry-run promotion plan for run'), 2, `expected one dry-run plan/outcome per given run:\n${result.output}`);
    assert.ok(result.output.includes(`Dry-run promotion plan for run "${runA.runId}"`), `refused run plan/outcome header:\n${result.output}`);
    assert.ok(result.output.includes(`Dry-run promotion plan for run "${runB.runId}"`), `eligible run plan header:\n${result.output}`);
    assert.ok(result.output.includes(runB.featureBranch), `eligible run plan names its feature branch:\n${result.output}`);
    assert.ok(result.output.includes(runB.file), `eligible run plan lists its changed file:\n${result.output}`);
    assert.match(result.output, /paused|not completed|incomplete/i, `output names the refusal reason for the paused run:\n${result.output}`);
    assertOutcomeLine(result, runA, /refused/i, 'refused dry-run run');
    assertOutcomeLine(result, runB, /dry-run/i, 'eligible dry-run run');
    assert.equal(countOccurrences(result.output, 'not-attempted'), 0, `dry-run must not mark a later given run not-attempted:\n${result.output}`);
    assertMultiDryRunMutatedNothing(fx, before, cloneHeadsBefore, clonePorcelainBefore);
    assert.deepEqual(multiMetadataSnapshot(fx), metadataBefore, 'dry run mutated sandbox metadata');
    assert.deepEqual(readOrderLines(fx.scriptsDir, 'gate-order.txt'), [], 'dry run ran a post-merge gate');
    assert.deepEqual(readOrderLines(fx.scriptsDir, 'judge-order.txt'), [], 'dry run ran the post-merge judge');
    assert.deepEqual(readOrderLines(fx.scriptsDir, 'review-order.txt'), [], 'dry run ran the post-merge review');
  } finally {
    removeMultiPromoteFixture(fx);
  }
});

await parent.test('00098 AC5: a finished multi-promote reports each run outcome with its feature branch and ship-ready status', () => {
  const a = mRun('a', '00001-demo');
  const b = mRun('b', '00002-second');
  const fx = createMultiPromoteFixture({ runs: [a, b] });
  try {
    const [runA, runB] = fx.runs;
    const result = runMultiPromote(fx.dir, ['--run-id', runB.runId, '--run-id', runA.runId]);
    assert.equal(result.status, 0, result.output);
    assertOutcomeLine(result, runB, /ship-ready/, 'first promoted run');
    assertOutcomeLine(result, runA, /ship-ready/, 'second promoted run');
    assertMultiShipReady(fx, runA);
    assertMultiShipReady(fx, runB);
  } finally {
    removeMultiPromoteFixture(fx);
  }
});

await parent.test('00098 AC5: a finished multi-promote --dry-run reports each run outcome with its feature branch and dry-run status', () => {
  const a = mRun('a', '00001-demo');
  const b = mRun('b', '00002-second');
  const fx = createMultiPromoteFixture({ runs: [a, b] });
  try {
    const [runA, runB] = fx.runs;
    const result = runMultiPromote(fx.dir, ['--run-id', runA.runId, '--run-id', runB.runId, '--dry-run']);
    assert.equal(result.status, 0, result.output);
    assertOutcomeLine(result, runA, /dry-run/i, 'first dry-run');
    assertOutcomeLine(result, runB, /dry-run/i, 'second dry-run');
    assert.equal(branchExists(fx.dir, runA.featureBranch), false, 'dry-run outcome created a feature branch');
    assert.equal(branchExists(fx.dir, runB.featureBranch), false, 'dry-run outcome created a feature branch');
  } finally {
    removeMultiPromoteFixture(fx);
  }
});

await parent.test('00098 AC5: a multi-promote stopped by a refusal reports the promoted, refused, and not-attempted run outcomes with feature branches', () => {
  const a = mRun('a', '00001-demo');
  const b = mRun('b', '00002-second', { mutateState: (state) => { state.status = 'paused'; } });
  const c = mRun('c', '00003-third');
  const fx = createMultiPromoteFixture({ runs: [a, b, c] });
  try {
    const [runA, runB, runC] = fx.runs;
    const result = runMultiPromote(fx.dir, ['--run-id', runA.runId, '--run-id', runB.runId, '--run-id', runC.runId]);
    assert.notEqual(result.status, 0, result.output);
    assertOutcomeLine(result, runA, /ship-ready/, 'promoted run before the stop');
    assertOutcomeLine(result, runB, /refused|failed|not promoted|pending-eval/i, 'refused run that stopped the sequence');
    assertOutcomeLine(result, runC, /not[- ]attempted|skipped|not promoted|stopped/i, 'later run left unattempted by the stop');
    assertMultiShipReady(fx, runA);
    assertMultiNotPromoted(fx, runB);
    assertMultiNotPromoted(fx, runC);
  } finally {
    removeMultiPromoteFixture(fx);
  }
});

await parent.test('00098 AC5: a multi-promote stopped by a failed post-merge evaluation reports pending-eval and not-attempted outcomes with feature branches', () => {
  const a = mRun('a', '00001-demo');
  const b = mRun('b', '00002-second');
  const c = mRun('c', '00003-third');
  const fx = createMultiPromoteFixture({ runs: [a, b, c], gateFailOnRun: 2 });
  try {
    const [runA, runB, runC] = fx.runs;
    const result = runMultiPromote(fx.dir, ['--run-id', runA.runId, '--run-id', runB.runId, '--run-id', runC.runId]);
    assert.notEqual(result.status, 0, result.output);
    assertOutcomeLine(result, runA, /ship-ready/, 'promoted run before the stop');
    assertOutcomeLine(result, runB, /pending-eval|pending evaluation/i, 'run stopped in pending evaluation');
    assertOutcomeLine(result, runC, /not[- ]attempted|skipped|not promoted|stopped/i, 'later run left unattempted by the stop');
    assertMultiShipReady(fx, runA);
    const metaB = sandbox.readMetadata(fx.dir, runB.runId, fx.sandboxRoot);
    assert.equal(metaB.promoteStatus, 'pending-eval', `failed evaluation stays pending-eval: ${JSON.stringify(metaB)}`);
    assertMultiNotPromoted(fx, runC);
  } finally {
    removeMultiPromoteFixture(fx);
  }
});

// --- Spec 00098: AC6 coordinator docs + AC7 coverage gaps (mixed/duplicate ids) ---

await parent.test('00098 AC7: mixed repeated --run-id plus --run-ids promotes in the order given on the command line', () => {
  const a = mRun('a', '00001-demo');
  const b = mRun('b', '00002-second');
  const c = mRun('c', '00003-third');
  const fx = createMultiPromoteFixture({ runs: [a, b, c] });
  try {
    const [runA, runB, runC] = fx.runs;
    const result = runMultiPromote(fx.dir, ['--run-id', runB.runId, '--run-ids', `${runA.runId},${runC.runId}`]);
    assert.equal(result.status, 0, result.output);
    assert.deepEqual(introducedMarkers(fx.scriptsDir, 'gate-order.txt'), ['work-b.txt', 'work-a.txt', 'work-c.txt'], 'mixed flags promote in argv order, not grouped by flag kind');
    assertMultiShipReady(fx, runA);
    assertMultiShipReady(fx, runB);
    assertMultiShipReady(fx, runC);
  } finally {
    removeMultiPromoteFixture(fx);
  }
});
});

test('00448 consolidated sdw_sandbox group 4 (4 cases)', async (parent) => {
await parent.test('00098 AC7: mixed repeated --run-id plus --run-ids --dry-run prints plans in argv order and merges nothing', () => {
  const a = mRun('a', '00001-demo');
  const b = mRun('b', '00002-second');
  const c = mRun('c', '00003-third');
  const fx = createMultiPromoteFixture({ runs: [a, b, c] });
  try {
    const [runA, runB, runC] = fx.runs;
    const before = promoteSnapshot(fx.dir);
    const cloneHeadsBefore = Object.fromEntries(fx.runs.map((run) => [run.runId, gitOut(run.meta.absoluteRoot, ['rev-parse', 'HEAD'])]));
    const clonePorcelainBefore = Object.fromEntries(fx.runs.map((run) => [run.runId, gitOut(run.meta.absoluteRoot, ['status', '--porcelain'])]));
    const givenOrder = [runB, runA, runC];

    const result = runMultiPromote(fx.dir, ['--run-id', runB.runId, '--run-ids', `${runA.runId},${runC.runId}`, '--dry-run']);
    assert.equal(result.status, 0, result.output);
    assert.equal(countOccurrences(result.output, 'Dry-run promotion plan for run'), 3, `expected one dry-run plan per given run:\n${result.output}`);
    const planIndexes = givenOrder.map((run) => result.output.indexOf(`Dry-run promotion plan for run "${run.runId}"`));
    assert.ok(planIndexes.every((index) => index >= 0), 'every given run has a plan');
    assert.ok(planIndexes[0] < planIndexes[1] && planIndexes[1] < planIndexes[2], `mixed-flag plans are printed in argv order: ${planIndexes.join(', ')}`);
    assertMultiDryRunMutatedNothing(fx, before, cloneHeadsBefore, clonePorcelainBefore);
    assert.deepEqual(readOrderLines(fx.scriptsDir, 'gate-order.txt'), [], 'dry run ran a post-merge gate');
  } finally {
    removeMultiPromoteFixture(fx);
  }
});

// Characterization of current code (sandbox.cjs ship-ready early return,
// orchestrator_protocol.md: re-promoting ship-ready reports the existing
// promotion): a duplicated run id is promoted once, the repeat reports
// already ship-ready without a second merge or evaluation, and the
// sequence continues with the next given run.
await parent.test('00098 AC7: a duplicated run id promotes once, reports already ship-ready on the repeat, and continues the sequence', () => {
  const a = mRun('a', '00001-demo');
  const b = mRun('b', '00002-second');
  const fx = createMultiPromoteFixture({ runs: [a, b] });
  try {
    const [runA, runB] = fx.runs;
    const result = runMultiPromote(fx.dir, ['--run-id', runA.runId, '--run-id', runA.runId, '--run-id', runB.runId]);
    assert.equal(result.status, 0, result.output);
    assert.match(result.output, /already ship-ready/i, 'the repeated run is reported as already ship-ready, not re-merged');
    assert.deepEqual(introducedMarkers(fx.scriptsDir, 'gate-order.txt'), ['work-a.txt', 'work-b.txt'], 'post-merge gates ran once per distinct run');
    assertOutcomeLine(result, runA, /ship-ready/, 'duplicated run outcome');
    assertOutcomeLine(result, runB, /ship-ready/, 'run after the duplicate');
    assertMultiShipReady(fx, runA);
    assertMultiShipReady(fx, runB);
  } finally {
    removeMultiPromoteFixture(fx);
  }
});

await parent.test('00098 AC7: a duplicated run id under --dry-run prints a plan per given occurrence and merges nothing', () => {
  const a = mRun('a', '00001-demo');
  const fx = createMultiPromoteFixture({ runs: [a] });
  try {
    const [runA] = fx.runs;
    const before = promoteSnapshot(fx.dir);
    const cloneHeadsBefore = Object.fromEntries(fx.runs.map((run) => [run.runId, gitOut(run.meta.absoluteRoot, ['rev-parse', 'HEAD'])]));
    const clonePorcelainBefore = Object.fromEntries(fx.runs.map((run) => [run.runId, gitOut(run.meta.absoluteRoot, ['status', '--porcelain'])]));

    const result = runMultiPromote(fx.dir, ['--run-ids', `${runA.runId},${runA.runId}`, '--dry-run']);
    assert.equal(result.status, 0, result.output);
    assert.equal(countOccurrences(result.output, `Dry-run promotion plan for run "${runA.runId}"`), 2, `expected one dry-run plan per given occurrence:\n${result.output}`);
    assertMultiDryRunMutatedNothing(fx, before, cloneHeadsBefore, clonePorcelainBefore);
  } finally {
    removeMultiPromoteFixture(fx);
  }
});

await parent.test('00098 AC6: sdw-run skill documentation describes the coordinator workflow (parallel sandbox sessions, sandbox list, multi-promote in order with stop-on-failure, then ship)', () => {
  const docPaths = [
    path.join(__dirname, '..', 'skills', 'sdw-run', 'SKILL.md'),
    path.join(__dirname, '..', 'skills', 'sdw-run', 'references', 'orchestrator_protocol.md')
  ];
  const corpus = docPaths.map((p) => fs.readFileSync(p, 'utf8')).join('\n\n');
  const paragraphs = corpus.split(/\n\s*\n/);
  const paraHas = (...patterns) => paragraphs.some((para) => patterns.every((pattern) => pattern.test(para)));

  assert.ok(paraHas(/parallel|concurrent|separate (agent )?session/i, /sandbox/i), 'docs describe parallel/separate sandbox sessions');
  assert.ok(paraHas(/sandbox list/i, /sandbox report/i), 'docs name sandbox list (and report) as the coordinator completion discovery step');
  assert.match(corpus, /multi-promote|--run-ids/i, 'docs name the multi-promote operation for several finished sandboxes');
  assert.ok(paraHas(/multi-promote|--run-ids/i, /sequential/i, /order/i), 'docs state multi-promote runs sequentially in the order given');
  assert.ok(paraHas(/multi-promote|--run-ids/i, /stop|halt/i, /fail|refus|conflict|pending-eval/i), 'docs state multi-promote stops at the first refusal, conflict, or failed evaluation');
  assert.ok(paraHas(/earlier|previous|already promoted/i, /kept|remain|in place|not attempted|no later/i), 'docs state earlier promotions stay in place and no later promotion is attempted after a stop');
  assert.ok(paraHas(/multi-promote|--run-ids/i, /ship/i), 'docs place ship (ship-ready via sdw-ship-pr) after the multi-promote step');
});
});

// --- Spec 00112: after promoting a sandboxed run, ask whether to remove the
// promoted sandbox files (AC1-AC3, test-authoring / TDD red) ---
// Contract pinned here: on a successful promote recording ship-ready, the CLI
// asks interactively whether to remove that run's sandbox clone (default no).
// Confirmation deletes the clone exactly like `sandbox clean --run-id <id>`
// (metadata/report retained). Non-interactive contexts (no TTY, or the
// existing --unattended flag consumed by sdw-run parseArgs) never prompt and
// never block: files are kept and the exact `sandbox clean` follow-up prints.
// Interactive prompting is driven with the existing --interactive flag plus a
// piped answer line, so a TTY is not required to exercise the prompt; without
// --interactive a piped answer is ignored (no-TTY skip).

function runPromoteWithInput(dir, runId, options = {}) {
  const input = typeof options.input === 'string' ? options.input : '';
  const extraArgs = Array.isArray(options.extraArgs) ? options.extraArgs : [];
  const proc = spawnSync(process.execPath, [SDW_RUN_CLI, 'sandbox', 'promote', '--run-id', runId, '--root', dir, ...extraArgs], {
    cwd: dir,
    encoding: 'utf8',
    input,
    timeout: 60000
  });
  const stdout = proc.stdout || '';
  const stderr = proc.stderr || '';
  return { status: proc.status, error: proc.error || null, stdout, stderr, output: `${stdout}\n${stderr}` };
}

function assertRemovalPromptShown(result, runId) {
  assert.ok(result.output.includes(runId), `prompt output names the promoted run id: ${result.output}`);
  assert.match(result.output, /remove[^\n?]*\?/i, `a removal question is asked on ship-ready: ${result.output}`);
  assert.match(result.output, /(\[\s*y\s*\/\s*N\s*\]|default[:\s]+no\b)/i, `prompt shows the default answer is no: ${result.output}`);
}

function assertRemovalPromptNotShown(result) {
  assert.doesNotMatch(result.output, /remove[^\n?]*\?/i, `no removal question is asked in a non-interactive context: ${result.output}`);
}

function assertCloneKeptExactly(fx) {
  const meta = assertShipReadyMetadata(fx);
  assert.equal(meta.status, 'promoted', 'declined/default removal keeps metadata status promoted (not cleaned)');
  assert.ok(!meta.cleanedAt, 'declined/default removal records no cleanedAt');
  assert.equal(fs.existsSync(fx.meta.absoluteRoot), true, 'clone directory is kept exactly (fallback value)');
  assert.equal(fs.existsSync(path.join(fx.meta.absoluteRoot, '.git')), true, 'kept clone is intact');
  const reportPath = path.join(fx.sandboxRoot, fx.runId, 'report.md');
  assert.ok(fs.existsSync(reportPath), 'sandbox report is retained');
  return meta;
}

test('00448 consolidated sdw_sandbox group 3 (6 cases)', async (parent) => {
await parent.test('00112 AC1+AC2: interactive confirm on ship-ready deletes the clone and retains metadata/report like sandbox clean', () => {
  const fx = createPromotableFixture();
  try {
    const result = runPromoteWithInput(fx.dir, fx.runId, { input: 'y\n', extraArgs: ['--interactive'] });
    assert.equal(result.error, null, `promote must not hang or time out: ${result.error && result.error.message}`);
    assert.equal(result.status, 0, result.output);
    assertRemovalPromptShown(result, fx.runId);
    assert.equal(fs.existsSync(fx.meta.absoluteRoot), false, 'confirmed removal deletes the clone directory');
    const meta = readPromoteMetadata(fx);
    assert.ok(meta, 'sandbox metadata is retained after confirmed removal');
    assert.equal(meta.status, 'cleaned', 'confirmed removal matches sandbox clean metadata status');
    assert.ok(meta.cleanedAt, 'confirmed removal records cleanedAt like sandbox clean');
    assert.equal(meta.promoteStatus, 'ship-ready', 'promotion fact is retained after removal');
    assert.equal(meta.promotedFeatureBranch, PROMOTE_FEATURE_BRANCH, 'promoted feature branch is retained after removal');
    const reportPath = path.join(fx.sandboxRoot, fx.runId, 'report.md');
    assert.ok(fs.existsSync(reportPath), 'sandbox report is retained after confirmed removal');
    const report = fs.readFileSync(reportPath, 'utf8');
    assert.match(report, /ship-ready/i, 'retained report still records the ship-ready promotion');
    assert.match(result.output, /removed[^\n]*(clone|sandbox|run)/i, `output prints what was removed: ${result.output}`);
  } finally {
    removePromotableFixture(fx);
  }
});

await parent.test('00112 AC1: interactive empty answer takes the default no and keeps the clone exactly', () => {
  const fx = createPromotableFixture();
  try {
    const result = runPromoteWithInput(fx.dir, fx.runId, { input: '\n', extraArgs: ['--interactive'] });
    assert.equal(result.error, null, `promote must not hang or time out: ${result.error && result.error.message}`);
    assert.equal(result.status, 0, result.output);
    assertRemovalPromptShown(result, fx.runId);
    assertCloneKeptExactly(fx);
  } finally {
    removePromotableFixture(fx);
  }
});

await parent.test('00112 AC1: interactive decline keeps the clone exactly', () => {
  const fx = createPromotableFixture();
  try {
    const result = runPromoteWithInput(fx.dir, fx.runId, { input: 'n\n', extraArgs: ['--interactive'] });
    assert.equal(result.error, null, `promote must not hang or time out: ${result.error && result.error.message}`);
    assert.equal(result.status, 0, result.output);
    assertRemovalPromptShown(result, fx.runId);
    assertCloneKeptExactly(fx);
  } finally {
    removePromotableFixture(fx);
  }
});

await parent.test('00112 AC1: an invalid prompt answer falls back to the exact default no (clone kept, promotion still ship-ready)', () => {
  const fx = createPromotableFixture();
  try {
    const result = runPromoteWithInput(fx.dir, fx.runId, { input: 'maybe\n', extraArgs: ['--interactive'] });
    assert.equal(result.error, null, `promote must not hang or time out on an invalid answer: ${result.error && result.error.message}`);
    assert.equal(result.status, 0, result.output);
    assertRemovalPromptShown(result, fx.runId);
    assertCloneKeptExactly(fx);
    assert.doesNotMatch(result.output, /removed[^\n]*(clone|sandbox)/i, 'invalid answer must not claim the clone was removed');
  } finally {
    removePromotableFixture(fx);
  }
});

await parent.test('00112 AC3: without a TTY the prompt is skipped, a piped yes is ignored, files are kept, and the sandbox clean follow-up prints', () => {
  const fx = createPromotableFixture();
  try {
    const result = runPromoteWithInput(fx.dir, fx.runId, { input: 'y\n', extraArgs: [] });
    assert.equal(result.error, null, `non-interactive promote must not block on a prompt: ${result.error && result.error.message}`);
    assert.equal(result.status, 0, result.output);
    assertRemovalPromptNotShown(result);
    assertCloneKeptExactly(fx);
    assert.ok(result.output.includes(`sandbox clean --run-id ${fx.runId}`), `exact sandbox clean follow-up command is printed: ${result.output}`);
  } finally {
    removePromotableFixture(fx);
  }
});

await parent.test('00112 AC3: --unattended never prompts, keeps the files, and prints the sandbox clean follow-up', () => {
  const fx = createPromotableFixture();
  try {
    const result = runPromoteWithInput(fx.dir, fx.runId, { input: 'y\n', extraArgs: ['--unattended'] });
    assert.equal(result.error, null, `unattended promote must not block on a prompt: ${result.error && result.error.message}`);
    assert.equal(result.status, 0, result.output);
    assertRemovalPromptNotShown(result);
    assertCloneKeptExactly(fx);
    assert.ok(result.output.includes(`sandbox clean --run-id ${fx.runId}`), `exact sandbox clean follow-up command is printed: ${result.output}`);
  } finally {
    removePromotableFixture(fx);
  }
});
});

// --- Spec 00112 AC4/AC5 (test-authoring, task-2-test): a failed promote must
// never offer removal. The clone is the evidence/recovery path for a
// pending-eval, conflicted, or refused promotion, so an interactive "yes"
// piped into such a run is ignored and the clone is kept exactly. ---

function assertExactRemovalPromptNotShown(result, runId) {
  assert.equal(result.output.includes(`Remove the sandbox clone for run "${runId}" now?`), false, `the exact removal prompt must not be offered after a failed promote: ${result.output}`);
  assert.doesNotMatch(result.output, /\[y\/N\]/i, `no [y/N] removal prompt after a failed promote: ${result.output}`);
  assert.doesNotMatch(result.output, /Removed clone for run/i, `failed promote must not claim the clone was removed: ${result.output}`);
}

function assertCloneKeptIntactAfterFailedPromote(fx, cloneHeadBefore) {
  assert.equal(fs.existsSync(fx.meta.absoluteRoot), true, 'clone directory is kept exactly after a failed promote (exact fallback)');
  assert.equal(fs.existsSync(path.join(fx.meta.absoluteRoot, '.git')), true, 'kept clone is intact');
  assert.equal(gitOut(fx.meta.absoluteRoot, ['rev-parse', 'HEAD']), cloneHeadBefore, 'clone HEAD is unchanged after a failed promote');
  const meta = readPromoteMetadata(fx);
  assert.ok(meta, 'sandbox metadata is retained after a failed promote');
  assert.ok(!meta.cleanedAt, 'failed promote records no cleanedAt');
  return meta;
}

test('00448 consolidated sdw_sandbox group 2 (4 cases)', async (parent) => {
await parent.test('00112 AC4+AC5: a pending-eval promotion never offers removal, even interactively with a piped yes', () => {
  const fx = createPromotableFixture({ gateMode: 'fail' });
  try {
    const cloneHeadBefore = gitOut(fx.meta.absoluteRoot, ['rev-parse', 'HEAD']);
    const result = runPromoteWithInput(fx.dir, fx.runId, { input: 'y\n', extraArgs: ['--interactive'] });
    assert.equal(result.error, null, `pending-eval promote must not hang on a prompt: ${result.error && result.error.message}`);
    assert.notEqual(result.status, 0, result.output);
    assert.match(result.output, /gate/i, 'message names the gate failure that left the promotion pending-eval');
    assertExactRemovalPromptNotShown(result, fx.runId);
    assertPendingEvaluation(fx);
    const meta = assertCloneKeptIntactAfterFailedPromote(fx, cloneHeadBefore);
    assert.equal(meta.promoteStatus, 'pending-eval', 'exact fallback after a failed gate is pending-eval, not ship-ready');
    assert.ok(fs.existsSync(path.join(fx.sandboxRoot, fx.runId, 'report.md')), 'pending-eval report is retained as the recovery evidence');
  } finally {
    removePromotableFixture(fx);
  }
});

await parent.test('00112 AC4+AC5: a conflicted promotion never offers removal, even interactively with a piped yes', () => {
  const fx = createPromotableFixture({
    commitSandbox: false,
    sandboxSetup(cloneRoot) {
      fs.writeFileSync(path.join(cloneRoot, 'shared.txt'), 'sandbox line\n');
      execSync('git add shared.txt && git commit -qm "sandbox shared"', { cwd: cloneRoot });
    }
  });
  try {
    const originalBranch = gitOut(fx.dir, ['rev-parse', '--abbrev-ref', 'HEAD']);
    execSync(`git switch -qc ${PROMOTE_FEATURE_BRANCH}`, { cwd: fx.dir });
    fs.writeFileSync(path.join(fx.dir, 'shared.txt'), 'feature line\n');
    execSync('git add shared.txt && git commit -qm "feature shared"', { cwd: fx.dir });
    const prePromoteTip = gitOut(fx.dir, ['rev-parse', 'HEAD']);
    execSync(`git switch -q ${originalBranch}`, { cwd: fx.dir });
    const cloneHeadBefore = gitOut(fx.meta.absoluteRoot, ['rev-parse', 'HEAD']);
    const clonePorcelainBefore = gitOut(fx.meta.absoluteRoot, ['status', '--porcelain']);

    const result = runPromoteWithInput(fx.dir, fx.runId, { input: 'y\n', extraArgs: ['--interactive'] });
    assert.equal(result.error, null, `conflicted promote must not hang on a prompt: ${result.error && result.error.message}`);
    assert.notEqual(result.status, 0, result.output);
    assert.match(result.output, /conflict/i, 'message names the merge conflict');
    assert.ok(result.output.includes('shared.txt'), `message names the conflicting file: ${result.output}`);
    assertExactRemovalPromptNotShown(result, fx.runId);
    assert.equal(gitOut(fx.dir, ['rev-parse', PROMOTE_FEATURE_BRANCH]), prePromoteTip, 'feature branch stays at its pre-promote tip');
    assert.equal(gitOut(fx.dir, ['rev-parse', '--abbrev-ref', 'HEAD']), originalBranch, 'workspace switched back to its original branch');
    assert.equal(gitOut(fx.meta.absoluteRoot, ['status', '--porcelain']), clonePorcelainBefore, 'clone working tree untouched');
    const meta = assertCloneKeptIntactAfterFailedPromote(fx, cloneHeadBefore);
    assert.equal(meta.status, 'active', 'exact fallback after a pre-merge refusal is the pre-promotion active status');
    assert.equal(meta.promoteStatus, undefined, 'conflicted promote records no promoteStatus');
  } finally {
    removePromotableFixture(fx);
  }
});

await parent.test('00112 AC4+AC5: a refused promotion never offers removal, even interactively with a piped yes', () => {
  const fx = createPromotableFixture();
  try {
    const orphan = createOrphanCommit(fx.dir);
    execSync(`git branch sdw-sandbox/${fx.runId} ${orphan.sha}`, { cwd: fx.dir });
    const cloneHeadBefore = gitOut(fx.meta.absoluteRoot, ['rev-parse', 'HEAD']);

    const result = runPromoteWithInput(fx.dir, fx.runId, { input: 'y\n', extraArgs: ['--interactive'] });
    assert.equal(result.error, null, `refused promote must not hang on a prompt: ${result.error && result.error.message}`);
    assert.notEqual(result.status, 0, result.output);
    assert.match(result.output, /refused|refusing/i, 'message names the refusal');
    assert.ok(result.output.includes(`sdw-sandbox/${fx.runId}`), 'message names the divergent sandbox branch');
    assertExactRemovalPromptNotShown(result, fx.runId);
    assert.equal(gitOut(fx.dir, ['rev-parse', `refs/heads/sdw-sandbox/${fx.runId}`]), orphan.sha, 'divergent branch tip was not overwritten');
    const meta = assertCloneKeptIntactAfterFailedPromote(fx, cloneHeadBefore);
    assert.equal(meta.status, 'active', 'exact fallback after a refused promote is the pre-promotion active status');
    assert.equal(meta.promoteStatus, undefined, 'refused promote records no promoteStatus');
  } finally {
    removePromotableFixture(fx);
  }
});

await parent.test('00112 AC4+AC5: a pending-eval attempt offers no removal, and the resumed ship-ready attempt prompts (confirm removes the clone)', () => {
  const fx = createPromotableFixture({ gateMode: 'flag' });
  try {
    const cloneHeadBefore = gitOut(fx.meta.absoluteRoot, ['rev-parse', 'HEAD']);
    const first = runPromoteWithInput(fx.dir, fx.runId, { input: 'y\n', extraArgs: ['--interactive'] });
    assert.equal(first.error, null, `first pending-eval attempt must not hang: ${first.error && first.error.message}`);
    assert.notEqual(first.status, 0, first.output);
    assertExactRemovalPromptNotShown(first, fx.runId);
    assertPendingEvaluation(fx);
    assertCloneKeptIntactAfterFailedPromote(fx, cloneHeadBefore);

    fs.rmSync(fx.flagPath, { force: true });
    const second = runPromoteWithInput(fx.dir, fx.runId, { input: 'y\n', extraArgs: ['--interactive'] });
    assert.equal(second.error, null, `resumed ship-ready attempt must not hang: ${second.error && second.error.message}`);
    assert.equal(second.status, 0, second.output);
    assertRemovalPromptShown(second, fx.runId);
    assert.equal(fs.existsSync(fx.meta.absoluteRoot), false, 'confirmed removal on the resumed ship-ready attempt deletes the clone');
    const meta = readPromoteMetadata(fx);
    assert.ok(meta, 'sandbox metadata is retained after confirmed removal on resume');
    assert.equal(meta.status, 'cleaned', 'resumed confirm matches sandbox clean metadata status');
    assert.equal(meta.promoteStatus, 'ship-ready', 'resumed promotion is recorded ship-ready before removal');
    assert.ok(meta.cleanedAt, 'resumed confirm records cleanedAt like sandbox clean');
  } finally {
    removePromotableFixture(fx);
  }
});
});

// --- Spec 00112 follow-up (PR #167 thread): duplicated run ids in an
// interactive multi-promote. A repeat occurrence must report the existing
// ship-ready promotion, continue the sequence, and never prompt again:
// re-prompting consumes the next distinct run's piped answer, and the
// cleaned-clone refusal used to stop the sequence after a confirmed
// removal. ---

function runMultiPromoteWithInput(dir, promoteArgs, input) {
  const proc = spawnSync(process.execPath, [SDW_RUN_CLI, 'sandbox', 'promote', ...promoteArgs, '--root', dir], {
    cwd: dir,
    encoding: 'utf8',
    input: typeof input === 'string' ? input : '',
    timeout: 120000
  });
  const stdout = proc.stdout || '';
  const stderr = proc.stderr || '';
  return { status: proc.status, error: proc.error || null, stdout, stderr, output: `${stdout}\n${stderr}` };
}

function removalPromptCount(result, runId) {
  return countOccurrences(result.output, `Remove the sandbox clone for run "${runId}" now?`);
}

test('00448 consolidated sdw_sandbox group 1 (7 cases)', async (parent) => {
await parent.test('00112 duplicate after confirm: repeat reports already ship-ready, prompts once per distinct run, and piped answers stay aligned', () => {
  const a = mRun('a', '00001-demo');
  const b = mRun('b', '00002-second');
  const fx = createMultiPromoteFixture({ runs: [a, b] });
  try {
    const [runA, runB] = fx.runs;
    // Answers: A confirms removal, B declines. The duplicate A in between
    // must consume nothing, so the second line still belongs to B.
    const result = runMultiPromoteWithInput(fx.dir, ['--run-id', runA.runId, '--run-id', runA.runId, '--run-id', runB.runId, '--interactive'], 'y\nn\n');
    assert.equal(result.error, null, `promote must not hang: ${result.error && result.error.message}`);
    assert.equal(result.status, 0, result.output);
    assert.match(result.output, /already ship-ready/i, 'the repeat reports the existing ship-ready promotion');
    assert.equal(removalPromptCount(result, runA.runId), 1, `duplicate A must not prompt again:\n${result.output}`);
    assert.equal(removalPromptCount(result, runB.runId), 1, `B prompts exactly once:\n${result.output}`);
    assert.deepEqual(introducedMarkers(fx.scriptsDir, 'gate-order.txt'), ['work-a.txt', 'work-b.txt'], 'post-merge gates ran once per distinct run');
    assertOutcomeLine(result, runA, /ship-ready/, 'duplicated run outcome');
    assertOutcomeLine(result, runB, /ship-ready/, 'run after the duplicate');
    // A: confirmed removal, recorded ship-ready retained like sandbox clean.
    assert.equal(fs.existsSync(runA.meta.absoluteRoot), false, 'confirmed removal deletes the A clone');
    const metaA = sandbox.readMetadata(fx.dir, runA.runId, fx.sandboxRoot);
    assert.equal(metaA.status, 'cleaned', 'A metadata matches sandbox clean status');
    assert.equal(metaA.promoteStatus, 'ship-ready', 'A promotion fact is retained after removal');
    assert.ok(metaA.cleanedAt, 'A records cleanedAt');
    assert.ok(fs.existsSync(path.join(fx.sandboxRoot, runA.runId, 'report.md')), 'A report is retained');
    // B: its piped decline kept the clone exactly.
    assertMultiShipReady(fx, runB);
    assert.equal(fs.existsSync(runB.meta.absoluteRoot), true, 'B clone is kept by its own decline answer');
    assert.ok(!sandbox.readMetadata(fx.dir, runB.runId, fx.sandboxRoot).cleanedAt, 'B records no cleanedAt');
  } finally {
    removeMultiPromoteFixture(fx);
  }
});

await parent.test('00112 duplicate after decline: repeat does not prompt again and the next run receives its own piped answer', () => {
  const a = mRun('a', '00001-demo');
  const b = mRun('b', '00002-second');
  const fx = createMultiPromoteFixture({ runs: [a, b] });
  try {
    const [runA, runB] = fx.runs;
    // Answers: A declines, B confirms. If the duplicate A prompted again it
    // would consume B's "y" and remove A instead of B.
    const result = runMultiPromoteWithInput(fx.dir, ['--run-id', runA.runId, '--run-id', runA.runId, '--run-id', runB.runId, '--interactive'], 'n\ny\n');
    assert.equal(result.error, null, `promote must not hang: ${result.error && result.error.message}`);
    assert.equal(result.status, 0, result.output);
    assert.equal(removalPromptCount(result, runA.runId), 1, `duplicate A must not prompt again:\n${result.output}`);
    assert.equal(removalPromptCount(result, runB.runId), 1, `B prompts exactly once:\n${result.output}`);
    assert.deepEqual(introducedMarkers(fx.scriptsDir, 'gate-order.txt'), ['work-a.txt', 'work-b.txt'], 'post-merge gates ran once per distinct run');
    // A kept exactly by its decline; B removed by its own confirm.
    assertMultiShipReady(fx, runA);
    assert.equal(fs.existsSync(runA.meta.absoluteRoot), true, 'A clone is kept by its decline answer');
    assert.ok(!sandbox.readMetadata(fx.dir, runA.runId, fx.sandboxRoot).cleanedAt, 'A records no cleanedAt');
    assert.equal(fs.existsSync(runB.meta.absoluteRoot), false, 'B clone is removed by its own confirm answer');
    const metaB = sandbox.readMetadata(fx.dir, runB.runId, fx.sandboxRoot);
    assert.equal(metaB.status, 'cleaned', 'B metadata matches sandbox clean status');
    assert.equal(metaB.promoteStatus, 'ship-ready', 'B promotion fact is retained after removal');
    assert.ok(metaB.cleanedAt, 'B records cleanedAt');
  } finally {
    removeMultiPromoteFixture(fx);
  }
});

await parent.test('00112 interleaved duplicate: A,B,A prompts once per distinct run and continues to completion', () => {
  const a = mRun('a', '00001-demo');
  const b = mRun('b', '00002-second');
  const fx = createMultiPromoteFixture({ runs: [a, b] });
  try {
    const [runA, runB] = fx.runs;
    const result = runMultiPromoteWithInput(fx.dir, ['--run-id', runA.runId, '--run-id', runB.runId, '--run-id', runA.runId, '--interactive'], 'y\nn\n');
    assert.equal(result.error, null, `promote must not hang: ${result.error && result.error.message}`);
    assert.equal(result.status, 0, result.output);
    assert.equal(removalPromptCount(result, runA.runId), 1, `interleaved repeat A must not prompt again:\n${result.output}`);
    assert.equal(removalPromptCount(result, runB.runId), 1, `B prompts exactly once:\n${result.output}`);
    assert.deepEqual(introducedMarkers(fx.scriptsDir, 'gate-order.txt'), ['work-a.txt', 'work-b.txt'], 'post-merge gates ran once per distinct run');
    assert.equal(fs.existsSync(runA.meta.absoluteRoot), false, 'A clone removed by its confirm answer');
    assert.equal(sandbox.readMetadata(fx.dir, runA.runId, fx.sandboxRoot).promoteStatus, 'ship-ready', 'A stays ship-ready after removal');
    assertMultiShipReady(fx, runB);
    assert.equal(fs.existsSync(runB.meta.absoluteRoot), true, 'B clone kept by its decline answer');
  } finally {
    removeMultiPromoteFixture(fx);
  }
});

await parent.test('00112 single repeat invocation after decline: already-promoted re-promote exits 0 without prompting or removing', () => {
  const fx = createPromotableFixture();
  try {
    const first = runPromoteWithInput(fx.dir, fx.runId, { input: 'n\n', extraArgs: ['--interactive'] });
    assert.equal(first.status, 0, first.output);
    assert.equal(removalPromptCount(first, fx.runId), 1, `first invocation prompts once:\n${first.output}`);
    assertCloneKeptExactly(fx);
    const tipAfterFirst = gitOut(fx.dir, ['rev-parse', PROMOTE_FEATURE_BRANCH]);
    const countAfterFirst = gitOut(fx.dir, ['rev-list', '--count', PROMOTE_FEATURE_BRANCH]);

    const second = runPromoteWithInput(fx.dir, fx.runId, { input: 'y\n', extraArgs: ['--interactive'] });
    assert.equal(second.error, null, `repeat invocation must not hang: ${second.error && second.error.message}`);
    assert.equal(second.status, 0, second.output);
    assert.match(second.output, /already ship-ready/i, 'repeat invocation reports the existing promotion');
    assert.equal(removalPromptCount(second, fx.runId), 0, `already-promoted repeat must not prompt again:\n${second.output}`);
    assertCloneKeptExactly(fx);
    assert.equal(gitOut(fx.dir, ['rev-parse', PROMOTE_FEATURE_BRANCH]), tipAfterFirst, 'no second merge moved the feature branch');
    assert.equal(gitOut(fx.dir, ['rev-list', '--count', PROMOTE_FEATURE_BRANCH]), countAfterFirst, 'no second merge commit was created');
  } finally {
    removePromotableFixture(fx);
  }
});

await parent.test('00112 single repeat invocation after confirm: cleaned ship-ready re-promote reports already promoted, prompts nothing, exits 0', () => {
  const fx = createPromotableFixture();
  try {
    const first = runPromoteWithInput(fx.dir, fx.runId, { input: 'y\n', extraArgs: ['--interactive'] });
    assert.equal(first.status, 0, first.output);
    assert.equal(fs.existsSync(fx.meta.absoluteRoot), false, 'confirmed removal deletes the clone');
    const tipAfterFirst = gitOut(fx.dir, ['rev-parse', PROMOTE_FEATURE_BRANCH]);
    const metaAfterFirst = readPromoteMetadata(fx);
    assert.equal(metaAfterFirst.status, 'cleaned');
    assert.equal(metaAfterFirst.promoteStatus, 'ship-ready');

    const second = runPromoteWithInput(fx.dir, fx.runId, { input: 'y\n', extraArgs: ['--interactive'] });
    assert.equal(second.error, null, `repeat invocation must not hang: ${second.error && second.error.message}`);
    assert.equal(second.status, 0, second.output);
    assert.match(second.output, /already ship-ready/i, 'cleaned ship-ready repeat reports the existing promotion instead of the cleaned refusal');
    assert.equal(removalPromptCount(second, fx.runId), 0, `cleaned already-promoted repeat must not prompt:\n${second.output}`);
    assert.equal(fs.existsSync(fx.meta.absoluteRoot), false, 'clone stays removed');
    const meta = readPromoteMetadata(fx);
    assert.equal(meta.status, 'cleaned', 'cleaned status is retained');
    assert.equal(meta.promoteStatus, 'ship-ready', 'ship-ready fact is retained');
    assert.equal(meta.cleanedAt, metaAfterFirst.cleanedAt, 'cleanedAt is not rewritten by the repeat');
    assert.equal(gitOut(fx.dir, ['rev-parse', PROMOTE_FEATURE_BRANCH]), tipAfterFirst, 'no second merge moved the feature branch');
  } finally {
    removePromotableFixture(fx);
  }
});

await parent.test('00112 removal failure stops multi-promote with not-attempted outcomes for later runs and keeps the ship-ready clone', (t) => {
  if (typeof process.getuid === 'function' && process.getuid() === 0) {
    t.skip('permission-based removal failure cannot be triggered when running as root');
    return;
  }
  const a = mRun('a', '00001-demo');
  const b = mRun('b', '00002-second');
  const fx = createMultiPromoteFixture({ runs: [a, b] });
  const [runA, runB] = fx.runs;
  try {
    // A read-only clone root makes the confirmed cleanSandbox removal fail
    // deterministically (EACCES on unlink) after promotion is ship-ready.
    fs.chmodSync(runA.meta.absoluteRoot, 0o555);
    const result = runMultiPromoteWithInput(fx.dir, ['--run-id', runA.runId, '--run-id', runB.runId, '--interactive'], 'y\n');
    assert.equal(result.error, null, `promote must not hang: ${result.error && result.error.message}`);
    assert.notEqual(result.status, 0, `removal failure must exit non-zero:\n${result.output}`);
    assert.match(result.output, /EACCES|permission denied|failed to remove/i, `output names the removal failure:\n${result.output}`);
    assert.equal(removalPromptCount(result, runA.runId), 1, `A prompted once before the failed removal:\n${result.output}`);
    assert.equal(removalPromptCount(result, runB.runId), 0, `stopped sequence never prompts for B:\n${result.output}`);
    assert.doesNotMatch(result.output, new RegExp(`Removed clone for run "${runA.runId}"`), `failed removal must not claim the clone was removed:\n${result.output}`);
    assertOutcomeLine(result, runA, /ship-ready/, 'run whose removal failed stays ship-ready');
    assertOutcomeLine(result, runB, /not[- ]attempted/, 'later run left unattempted by the removal-failure stop');
    const metaA = sandbox.readMetadata(fx.dir, runA.runId, fx.sandboxRoot);
    assert.equal(metaA.promoteStatus, 'ship-ready', 'promotion stays ship-ready after the failed removal');
    assert.equal(metaA.status, 'promoted', 'failed removal does not mark the run cleaned');
    assert.ok(!metaA.cleanedAt, 'failed removal records no cleanedAt');
    assert.equal(fs.existsSync(runA.meta.absoluteRoot), true, 'clone is kept when its removal fails');
    assertMultiNotPromoted(fx, runB);
    assert.equal(gitOut(runB.meta.absoluteRoot, ['rev-parse', 'HEAD']), runB.sandboxTip, 'later sandbox clone untouched');
  } finally {
    try { fs.chmodSync(runA.meta.absoluteRoot, 0o755); } catch (e) {}
    removeMultiPromoteFixture(fx);
  }
});

await parent.test('00112 dry-run on an already-promoted cleaned run prompts nothing, removes nothing, and still plans later runs', () => {
  const a = mRun('a', '00001-demo');
  const b = mRun('b', '00002-second');
  const fx = createMultiPromoteFixture({ runs: [a, b] });
  try {
    const [runA, runB] = fx.runs;
    const first = runMultiPromoteWithInput(fx.dir, ['--run-id', runA.runId, '--interactive'], 'y\n');
    assert.equal(first.status, 0, first.output);
    assert.equal(fs.existsSync(runA.meta.absoluteRoot), false, 'setup: A clone removed after confirm');
    const metaAAfterFirst = sandbox.readMetadata(fx.dir, runA.runId, fx.sandboxRoot);
    const before = promoteSnapshot(fx.dir);

    const result = runMultiPromoteWithInput(fx.dir, ['--run-id', runA.runId, '--run-id', runB.runId, '--interactive', '--dry-run'], 'y\n');
    assert.equal(result.error, null, `dry-run must not hang: ${result.error && result.error.message}`);
    assert.equal(result.status, 0, result.output);
    assert.match(result.output, /already ship-ready/i, 'dry-run repeat of the cleaned ship-ready run reports the existing promotion');
    assert.equal(removalPromptCount(result, runA.runId), 0, `dry-run already-promoted run must not prompt:\n${result.output}`);
    assert.equal(removalPromptCount(result, runB.runId), 0, `dry-run must not prompt for a removal:\n${result.output}`);
    assert.ok(result.output.includes(`Dry-run promotion plan for run "${runB.runId}"`), `later run still gets its dry-run plan:\n${result.output}`);
    const metaA = sandbox.readMetadata(fx.dir, runA.runId, fx.sandboxRoot);
    assert.equal(metaA.cleanedAt, metaAAfterFirst.cleanedAt, 'dry-run does not rewrite A metadata');
    assert.equal(fs.existsSync(runA.meta.absoluteRoot), false, 'dry-run does not resurrect or re-remove the A clone');
    assertMultiNotPromoted(fx, runB);
    assert.deepEqual(promoteSnapshot(fx.dir), before, 'dry-run mutated the real workspace');
  } finally {
    removeMultiPromoteFixture(fx);
  }
});
});
