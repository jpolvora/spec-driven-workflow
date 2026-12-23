'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const REVIEW_DRY_RUN = require('../bin/review-dry-run.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');
const SCRIPT = path.join(REPO_ROOT, 'bin', 'review-dry-run.cjs');
const WORKFLOW = path.join(REPO_ROOT, '.github', 'workflows', 'agentic-code-review.yml');

const FAKE_RUNNER = `#!/usr/bin/env bash
const provider = {
  'opencode-go': { type: 'api', key: process.env.OPENCODE_API_KEY || '' },
};
`;

function writeExecutable(file, content) {
  fs.writeFileSync(file, content, 'utf8');
  fs.chmodSync(file, 0o755);
}

function cleanBaseEnv() {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  for (const key of Object.keys(env)) {
    if (key.startsWith('AGENTIC_CODE_REVIEWERS_')) delete env[key];
  }
  delete env.OPENCODE_API_KEY;
  delete env.CURSOR_API_KEY;
  return env;
}

function createStubs() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-review-stubs-'));
  const bashLog = path.join(dir, 'bash.log');
  const ghLog = path.join(dir, 'gh.log');

  writeExecutable(
    path.join(dir, 'curl'),
    `#!/bin/sh
out=""
while [ "$#" -gt 0 ]; do
  if [ "$1" = "-o" ]; then
    shift
    out="$1"
  fi
  shift
done
if [ -z "$out" ]; then
  echo "curl stub: missing -o" >&2
  exit 2
fi
cat > "$out" <<'RUNNER_EOF'
${FAKE_RUNNER}RUNNER_EOF
exit 0
`,
  );

  writeExecutable(
    path.join(dir, 'bash'),
    `#!/bin/sh
log="\${SDW_REVIEW_TEST_LOG:-}"
if [ -n "$log" ]; then
  : > "$log"
  printf 'ARGC=%s\\n' "$#" >> "$log"
  i=0
  for arg in "$@"; do
    printf 'ARG[%s]=%s\\n' "$i" "$arg" >> "$log"
    i=$((i + 1))
  done
  printf 'TIMEOUT=%s\\n' "\${AGENTIC_CODE_REVIEWERS_TIMEOUT_MS-}" >> "$log"
  printf 'VERBOSE=%s\\n' "\${AGENTIC_CODE_REVIEWERS_VERBOSE-}" >> "$log"
  printf 'EXTRA_EXCLUDE=%s\\n' "\${AGENTIC_CODE_REVIEWERS_EXTRA_EXCLUDE_PATTERNS-}" >> "$log"
fi
exit 0
`,
  );

  writeExecutable(
    path.join(dir, 'gh'),
    `#!/bin/sh
log="\${SDW_REVIEW_TEST_GH_LOG:-}"
if [ -n "$log" ]; then
  printf '%s\\n' "$*" >> "$log"
fi
if [ "\${SDW_REVIEW_TEST_GH_FAIL:-0}" = "1" ]; then
  exit 1
fi
jq=0
for arg in "$@"; do
  if [ "$arg" = "--jq" ]; then jq=1; fi
done
if [ "$jq" = "1" ]; then
  printf '%s\\n' "\${SDW_REVIEW_TEST_PR_BASE:-develop}"
else
  printf '{"baseRefName":"%s","headRefName":"feature/parity","number":7}\\n' "\${SDW_REVIEW_TEST_PR_BASE:-develop}"
fi
exit 0
`,
  );

  return { dir, bashLog, ghLog };
}

function git(cwd, args) {
  const result = spawnSync('git', args, { cwd, encoding: 'utf8' });
  assert.equal(result.status, 0, `git ${args.join(' ')} failed: ${result.stderr}`);
}

function createTempRepo({ detached = false } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-review-repo-'));
  git(dir, ['init', '-b', 'main']);
  git(dir, ['config', 'user.email', 'test@example.com']);
  git(dir, ['config', 'user.name', 'Test']);
  fs.writeFileSync(path.join(dir, 'README.md'), '# test\n', 'utf8');
  git(dir, ['add', 'README.md']);
  git(dir, ['commit', '-m', 'init']);
  git(dir, ['checkout', '-b', 'feature/parity']);
  fs.writeFileSync(path.join(dir, 'feature.txt'), 'feature\n', 'utf8');
  git(dir, ['add', 'feature.txt']);
  git(dir, ['commit', '-m', 'feature']);
  if (detached) git(dir, ['checkout', '--detach', 'HEAD']);
  return dir;
}

function runDryRun(stubs, cwd, extraEnv) {
  const env = baseEnvFor(stubs, extraEnv);
  return spawnSync(process.execPath, [SCRIPT], {
    cwd,
    env,
    encoding: 'utf8',
  });
}

function baseEnvFor(stubs, extraEnv) {
  const env = cleanBaseEnv();
  env.PATH = `${stubs.dir}${path.delimiter}${env.PATH || ''}`;
  env.OPENCODE_API_KEY = 'test-key';
  env.AGENTIC_CODE_REVIEWERS_ENGINE = 'opencode';
  env.SDW_REVIEW_TEST_LOG = stubs.bashLog;
  env.SDW_REVIEW_TEST_GH_LOG = stubs.ghLog;
  return { ...env, ...extraEnv };
}

function readBashLog(logFile) {
  assert.ok(fs.existsSync(logFile), 'dry-run bash invocation log exists');
  const lines = fs.readFileSync(logFile, 'utf8').split(/\r?\n/);
  const args = [];
  const env = {};
  for (const line of lines) {
    let match = line.match(/^ARG\[(\d+)\]=(.*)$/);
    if (match) {
      args[Number(match[1])] = match[2];
      continue;
    }
    match = line.match(/^(TIMEOUT|VERBOSE|EXTRA_EXCLUDE)=(.*)$/);
    if (match) env[match[1]] = match[2];
  }
  return { args, env };
}

function argValue(args, flag) {
  const indexes = [];
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === flag) indexes.push(i);
  }
  assert.equal(indexes.length, 1, `expected exactly one ${flag} argument, got args: ${JSON.stringify(args)}`);
  return args[indexes[0] + 1];
}

function cleanup(paths) {
  for (const item of paths) {
    if (item) fs.rmSync(item, { recursive: true, force: true });
  }
}

test('AC1: explicit AGENTIC_CODE_REVIEWERS_SOURCE_BRANCH is passed as --source-branch and beats git detection on detached HEAD', () => {
  const stubs = createStubs();
  const repo = createTempRepo({ detached: true });
  try {
    const override = 'refs/heads/feature/explicit-override';
    const result = runDryRun(stubs, repo, {
      AGENTIC_CODE_REVIEWERS_SOURCE_BRANCH: override,
      AGENTIC_CODE_REVIEWERS_TARGET_BRANCH: 'refs/heads/master',
      SDW_REVIEW_TEST_GH_FAIL: '1',
    });
    assert.equal(result.status, 0, `dry-run failed: ${result.stderr}`);

    const { args } = readBashLog(stubs.bashLog);
    assert.equal(argValue(args, '--source-branch'), override);

    const config = REVIEW_DRY_RUN.resolveReviewerConfig({
      OPENCODE_API_KEY: 'test-key',
      AGENTIC_CODE_REVIEWERS_SOURCE_BRANCH: override,
    });
    assert.equal(config.sourceBranch, override);
    assert.equal(argValue(REVIEW_DRY_RUN.buildReviewerArgs(config), '--source-branch'), override);
  } finally {
    cleanup([stubs.dir, repo]);
  }
});

test('AC2: local dry-run timeout resolves from AGENTIC_CODE_REVIEWERS_TIMEOUT_MS or defaults to 180000', () => {
  const baseEnv = { OPENCODE_API_KEY: 'test-key' };
  const defaultConfig = REVIEW_DRY_RUN.resolveReviewerConfig(baseEnv);
  const defaultEnv = REVIEW_DRY_RUN.buildReviewerEnv(defaultConfig, null, baseEnv);
  assert.equal(defaultEnv.AGENTIC_CODE_REVIEWERS_TIMEOUT_MS, '180000');

  const explicitEnvInput = { OPENCODE_API_KEY: 'test-key', AGENTIC_CODE_REVIEWERS_TIMEOUT_MS: '600000' };
  const explicitConfig = REVIEW_DRY_RUN.resolveReviewerConfig(explicitEnvInput);
  const explicitEnv = REVIEW_DRY_RUN.buildReviewerEnv(explicitConfig, null, explicitEnvInput);
  assert.equal(explicitEnv.AGENTIC_CODE_REVIEWERS_TIMEOUT_MS, '600000');
});

test('AC2: CI workflow uses vars.SDW_CODE_REVIEW_TIMEOUT_MS with 180000 default and no 1200000 override', () => {
  const workflow = fs.readFileSync(WORKFLOW, 'utf8');
  assert.ok(!workflow.includes('1200000'), 'workflow must not contain the hardcoded 1200000 timeout override');

  const timeoutVar = /AGENTIC_CODE_REVIEWERS_TIMEOUT_MS:\s*\$\{\{\s*vars\.SDW_CODE_REVIEW_TIMEOUT_MS\s*\|\|\s*'180000'\s*\}\}/;
  assert.match(workflow, timeoutVar, 'workflow must define timeout from vars.SDW_CODE_REVIEW_TIMEOUT_MS || 180000');

  const assignmentLines = workflow
    .split(/\r?\n/)
    .filter((line) => /^\s*AGENTIC_CODE_REVIEWERS_TIMEOUT_MS\s*:/.test(line));
  assert.ok(assignmentLines.length >= 1, 'workflow must assign AGENTIC_CODE_REVIEWERS_TIMEOUT_MS at least once');
  for (const line of assignmentLines) {
    assert.match(line, timeoutVar, `unexpected hardcoded timeout assignment: ${line.trim()}`);
  }
});

test('AC3: dry-run defaults target branch to the open pull request base branch', () => {
  const stubs = createStubs();
  const repo = createTempRepo();
  try {
    const result = runDryRun(stubs, repo, {
      SDW_REVIEW_TEST_PR_BASE: 'develop',
    });
    assert.equal(result.status, 0, `dry-run failed: ${result.stderr}`);

    const { args } = readBashLog(stubs.bashLog);
    assert.equal(argValue(args, '--target-branch'), 'refs/heads/develop');
  } finally {
    cleanup([stubs.dir, repo]);
  }
});

test('AC3: dry-run target override beats pull request base branch resolution', () => {
  const stubs = createStubs();
  const repo = createTempRepo();
  try {
    const result = runDryRun(stubs, repo, {
      AGENTIC_CODE_REVIEWERS_TARGET_BRANCH: 'refs/heads/release/override',
      SDW_REVIEW_TEST_PR_BASE: 'develop',
    });
    assert.equal(result.status, 0, `dry-run failed: ${result.stderr}`);

    const { args } = readBashLog(stubs.bashLog);
    assert.equal(argValue(args, '--target-branch'), 'refs/heads/release/override');
  } finally {
    cleanup([stubs.dir, repo]);
  }
});

test('AC3: dry-run without an open pull request keeps the documented refs/heads/master fallback', () => {
  const stubs = createStubs();
  const repo = createTempRepo();
  try {
    const result = runDryRun(stubs, repo, {
      SDW_REVIEW_TEST_GH_FAIL: '1',
    });
    assert.equal(result.status, 0, `dry-run failed: ${result.stderr}`);

    const { args } = readBashLog(stubs.bashLog);
    assert.equal(argValue(args, '--target-branch'), 'refs/heads/master');
  } finally {
    cleanup([stubs.dir, repo]);
  }
});
