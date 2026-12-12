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

test('AC6-AC8: sandbox creates a local clone on a throwaway branch without origin', () => {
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

test('AC34: only the source branch is cloned (single-branch)', () => {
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

test('AC35: detached HEAD is cloned at the exact commit', () => {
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

test('AC36-AC38: sandboxDir config is token-resolved and honored everywhere', () => {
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

test('AC39: a custom sandboxDir inside the project root is rejected', () => {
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

test('AC40: an existing sandbox target halts creation with the cleanup command', () => {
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

test('AC41: clean removes an orphaned sandbox directory without metadata', () => {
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

test('AC9: dirty source is warned and recorded in metadata', () => {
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

test('AC33: an uncommitted specification is copied into the clone', () => {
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

test('AC15: node_modules is linked into the clone when present', () => {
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

test('AC10: nested sandbox execution is rejected', () => {
  const dir = createRepo();
  try {
    const meta = sandbox.createSandbox({ sourceRoot: dir, runId: 'run-nested' });
    assert.throws(() => sandbox.createSandbox({ sourceRoot: meta.absoluteRoot, runId: 'run-nested-2' }), /Nested sandbox/);
  } finally {
    removeRepo(dir);
  }
});

test('AC5: sandbox requires a git repository', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-sandbox-nogit-'));
  try {
    assert.throws(() => sandbox.createSandbox({ sourceRoot: dir, runId: 'run-nogit' }), /requires a git repository/);
  } finally {
    removeRepo(dir);
  }
});

test('AC19-AC20: report captures steps, tasks, errors, and git facts', () => {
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

test('AC21-AC24: list, clean, and unknown ids', () => {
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

test('AC4/AC32: conflicting --dry-run/--sandbox and --sandbox/--push are rejected', () => {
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

test('AC1-AC3: plan-only dry run prints the plan and returns 0', () => {
  const root = path.resolve(__dirname, '..');
  const specDir = path.join(root, '.sdw', 'specs');
  const specFile = fs.readdirSync(specDir).find((name) => name.startsWith('00029-') && name.endsWith('.md'));
  const spec = path.join(specDir, specFile);
  const code = sdwRun.printRunDryRunPlan({
    targetRoot: root,
    resolvedSpec: spec,
    specSlug: specFile.replace(/\.md$/, ''),
    config: { scoreMin: 8, pushDelivery: true, scmProvider: 'github' },
    options: {}
  });
  assert.equal(code, 0);
});

test('AC42: dry run fails closed when the validator cannot run', () => {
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

test('AC43: sandbox report suggests fixes for failed runs', () => {
  const completed = sandbox.suggestSandboxFixes({ status: 'completed', errors: [], steps: {} });
  assert.deepEqual(completed, []);
  const failed = sandbox.suggestSandboxFixes({
    status: 'failed',
    errors: [{ step: 4, error: 'Evidence validation failed for task-1' }],
    steps: { 4: { status: 'failed' } }
  });
  assert.ok(failed.some(line => line.includes('evidence contract')));
});

test('AC44: any config load inside a sandbox clone inherits isolation', () => {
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

test('AC16: sandbox prompts carry absolute working directory and evidence path', () => {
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
    fs.writeFileSync(path.join(dir, '.sdw', 'config.json'), JSON.stringify({
      specsDir: '{projectRoot}/.sdw/specs',
      sandboxDir: `{temp}/${unique}`,
      scoreMin: 8,
      branching: { strategy: 'trunk', featurePrefix: 'feature/', workBranch: null },
      verification: { buildCommand: null, testCommand: 'npm test' }
    }, null, 2));
    execSync('git add -A && git commit -qm "fixture config"', { cwd: dir });
    const meta = sandbox.createSandbox({ sourceRoot: dir, runId, slug: PROMOTE_SLUG, sandboxDir: sandboxRoot });
    if (options.commitSandbox !== false) {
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

test('00093 AC1: sandbox promote subcommand exists in the sdw-run CLI', () => {
  assert.equal(typeof sandbox.promoteSandbox, 'function', 'sandbox.cjs exports promoteSandbox(sourceRoot, runId, sandboxDir, options)');
  const help = spawnSync(process.execPath, [SDW_RUN_CLI, '--help'], { cwd: path.resolve(__dirname, '..'), encoding: 'utf8' });
  const output = `${help.stdout || ''}\n${help.stderr || ''}`;
  assert.equal(help.status, 0, output);
  assert.match(output, /sandbox promote/, 'help names the promote subcommand');
});

test('00093 AC2: sandbox promote --dry-run prints the plan and mutates nothing', () => {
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

test('00093 AC3: promote with an unknown run id exits non-zero naming the run id', () => {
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

test('00093 AC3: promote of a cleaned sandbox (missing clone) exits non-zero naming the run id', () => {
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

test('00093 AC4: promote refuses when the sandbox run state is not completed', () => {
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

test('00093 AC4: promote refuses when a Step 4 task is not accepted', () => {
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

test('00093 AC4: promote refuses when a Step 4 verification gate has not passed', () => {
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

test('00093 AC5: promote refuses when the Step 5 score is below threshold', () => {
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

test('00093 AC5: promote refuses when the Step 5 score is missing', () => {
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

test('00093 AC6: promote refuses when the Step 7 review is not completed', () => {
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

test('00093 AC6: promote refuses when Step 7 recorded blocking findings', () => {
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

test('00093 AC7: promote refuses an empty baseCommit..HEAD range as nothing to promote', () => {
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

test('00093 AC8: promote refuses a dirty real workspace naming the dirty files and mutates nothing', () => {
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

test('00093 AC8: promote refuses a detached real HEAD naming the detached state and mutates nothing', () => {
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

test('00093 AC9: promote refuses when baseCommit is not an ancestor of an existing feature branch tip', () => {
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

test('00093 AC9: promote refuses when baseCommit is not an ancestor of the creation source tip', () => {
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

test('00093 AC10: promote refuses commit ranges containing excluded paths', () => {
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
