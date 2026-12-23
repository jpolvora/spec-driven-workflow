'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const REVIEW_DRY_RUN = require('../bin/review-dry-run.cjs');
const { satisfiesRange } = require('../skills/sdw-run/scripts/node_version_check.cjs');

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

function createFakeOpencodeCliPackage(root, version) {
  const pkgDir = path.join(root, 'node_modules', '@opencode', 'cli');
  fs.mkdirSync(path.join(pkgDir, 'bin'), { recursive: true });
  fs.writeFileSync(
    path.join(pkgDir, 'package.json'),
    JSON.stringify(
      {
        name: '@opencode/cli',
        version,
        bin: { opencode: './bin/opencode.exe', opencode2: './bin/opencode.exe' },
      },
      null,
      2,
    ),
    'utf8',
  );
  const versionScript = `#!/bin/sh
if [ "$1" = "--version" ]; then
  echo "${version}"
  exit 0
fi
exit 0
`;
  for (const name of ['opencode.exe', 'opencode2', 'opencode', 'opencode2.exe']) {
    writeExecutable(path.join(pkgDir, 'bin', name), versionScript);
  }
}

test('AC4: dry-run script does not enforce the former 2.5.1 @opencode/cli pin', () => {
  const source = fs.readFileSync(SCRIPT, 'utf8');
  assert.ok(
    !/PINNED_OPENCODE_V2_VERSION\s*=\s*['"]2\.5\.1['"]/.test(source),
    'bin/review-dry-run.cjs must not define a 2.5.1 pin constant',
  );
  assert.ok(
    !/version\s*!==\s*['"]2\.5\.1['"]/.test(source),
    'bin/review-dry-run.cjs must not reject installed @opencode/cli versions that differ from 2.5.1',
  );
});

test('AC4: dry-run v2 resolves the installed @opencode/cli version instead of forcing the 2.5.1 pin', () => {
  const stubs = createStubs();
  const repo = createTempRepo();
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-review-opencode-'));
  try {
    fs.mkdirSync(path.join(tempRoot, 'bin'), { recursive: true });
    fs.copyFileSync(SCRIPT, path.join(tempRoot, 'bin', 'review-dry-run.cjs'));
    createFakeOpencodeCliPackage(tempRoot, '2.9.0');

    const env = baseEnvFor(stubs, {
      AGENTIC_CODE_REVIEWERS_ENGINE: 'opencode-v2',
      AGENTIC_CODE_REVIEWERS_TARGET_BRANCH: 'refs/heads/master',
    });
    const result = spawnSync(process.execPath, [path.join(tempRoot, 'bin', 'review-dry-run.cjs')], {
      cwd: repo,
      env,
      encoding: 'utf8',
    });
    assert.equal(result.status, 0, `dry-run should accept a non-2.5.1 @opencode/cli version: ${result.stderr}`);

    const { args } = readBashLog(stubs.bashLog);
    assert.equal(argValue(args, '--engine'), 'opencode-v2');
  } finally {
    cleanup([stubs.dir, repo, tempRoot]);
  }
});

test('AC5: AGENTS.md section 9 documents latest-version parity, accepted skew risk, and the local-only non-v2 runner patch', () => {
  const agents = fs.readFileSync(path.join(REPO_ROOT, 'AGENTS.md'), 'utf8');
  const match = agents.match(/^## 9\. Local Code Review Dry Run[\s\S]*?(?=^## 10\.)/m);
  assert.ok(match, 'AGENTS.md must contain section 9 (Local Code Review Dry Run)');
  const section = match[0];

  assert.ok(
    !/pinned\s+`?@opencode\/cli@2\.5\.1/i.test(section),
    'section 9 must not claim a pinned @opencode/cli@2.5.1 prerequisite',
  );
  assert.ok(
    !/forces the pinned/i.test(section),
    'section 9 must not claim the dry-run forces a pinned binary',
  );

  assert.match(section, /@opencode\/cli/i, 'section 9 must name @opencode/cli');
  assert.match(section, /latest/i, 'section 9 must document latest-version resolution matching CI');
  assert.match(section, /\bCI\b/, 'section 9 must tie version resolution to CI parity');
  assert.match(section, /skew/i, 'section 9 must record the accepted local/CI version skew risk');
  assert.match(section, /local[- ]only/i, 'section 9 must document the local-only runner patch');
  assert.match(section, /patch/i, 'section 9 must describe the run.sh patch divergence');
  assert.match(section, /non-v2|non v2|legacy/i, 'section 9 must scope the patch to non-v2 engines');
});

test('AC6: v2 invocation parameters stay identical between local dry-run and CI workflow', () => {
  const workflow = fs.readFileSync(WORKFLOW, 'utf8');
  const stepMatch = workflow.match(
    /-\s+name:\s*Execute agentic code reviewer[\s\S]*?(?=\n\s*-\s+name:\s*Check for unresolved threads)/,
  );
  assert.ok(stepMatch, 'workflow must contain the Execute agentic code reviewer step');
  const step = stepMatch[0];

  const config = REVIEW_DRY_RUN.resolveReviewerConfig({ OPENCODE_API_KEY: 'test-key' });
  const args = REVIEW_DRY_RUN.buildReviewerArgs(config);
  const env = REVIEW_DRY_RUN.buildReviewerEnv(config, null, { OPENCODE_API_KEY: 'test-key' });

  assert.equal(config.engine, 'opencode-v2');

  const ciEngine = workflow.match(/REVIEW_ENGINE:\s*\$\{\{\s*vars\.SDW_CODE_REVIEW_ENGINE\s*\|\|\s*'([^']+)'\s*\}\}/);
  const ciModel = workflow.match(/REVIEW_MODEL:\s*\$\{\{\s*vars\.SDW_CODE_REVIEW_MODEL\s*\|\|\s*'([^']+)'\s*\}\}/);
  const ciVariant = workflow.match(/REVIEW_VARIANT:\s*\$\{\{\s*vars\.SDW_CODE_REVIEW_VARIANT\s*\|\|\s*'([^']+)'\s*\}\}/);
  assert.ok(ciEngine, 'workflow must define REVIEW_ENGINE default');
  assert.ok(ciModel, 'workflow must define REVIEW_MODEL default');
  assert.ok(ciVariant, 'workflow must define REVIEW_VARIANT default');

  assert.match(step, /--engine "\$ENGINE_ARG"/);
  assert.match(step, /\*\)\s*ENGINE_ARG="\$REVIEW_ENGINE"/);
  assert.match(step, /--model "\$REVIEW_MODEL"/);
  assert.match(step, /--variant "\$REVIEW_VARIANT"/);
  assert.equal(config.engine, ciEngine[1]);
  assert.equal(config.model, ciModel[1]);
  assert.equal(config.variant, ciVariant[1]);

  const ciStack = step.match(/--stack\s+([^\s\\]+)/);
  const ciPrompt = step.match(/--custom-prompt\s+([^\s\\]+)/);
  const ciScoreMin = step.match(/--score-min\s+([^\s\\]+)/);
  const ciPatterns = step.match(/--include-patterns\s+"([^"]+)"/);
  assert.ok(ciStack, 'workflow must pass --stack');
  assert.ok(ciPrompt, 'workflow must pass --custom-prompt');
  assert.ok(ciScoreMin, 'workflow must pass --score-min');
  assert.ok(ciPatterns, 'workflow must pass --include-patterns');
  assert.equal(argValue(args, '--stack'), ciStack[1]);
  assert.equal(argValue(args, '--custom-prompt'), ciPrompt[1]);
  assert.equal(argValue(args, '--score-min'), ciScoreMin[1]);
  assert.equal(argValue(args, '--include-patterns'), ciPatterns[1]);

  const ciMaxRounds = step.match(
    /AGENTIC_CODE_REVIEWERS_MAX_ROUNDS:\s*\$\{\{\s*vars\.SDW_CODE_REVIEW_MAX_ROUNDS\s*\|\|\s*'([^']+)'\s*\}\}/,
  );
  const ciExtraExcludes = step.match(/AGENTIC_CODE_REVIEWERS_EXTRA_EXCLUDE_PATTERNS:\s*"([^"]+)"/);
  assert.ok(ciMaxRounds, 'workflow must define AGENTIC_CODE_REVIEWERS_MAX_ROUNDS from repo var with default');
  assert.ok(ciExtraExcludes, 'workflow must define AGENTIC_CODE_REVIEWERS_EXTRA_EXCLUDE_PATTERNS');
  assert.equal(env.AGENTIC_CODE_REVIEWERS_MAX_ROUNDS, ciMaxRounds[1]);
  assert.equal(env.AGENTIC_CODE_REVIEWERS_EXTRA_EXCLUDE_PATTERNS, ciExtraExcludes[1]);
});

test('AC7: dry-run verbose env defaults to true when unset and preserves explicit override', () => {
  const baseEnv = { OPENCODE_API_KEY: 'test-key' };
  const config = REVIEW_DRY_RUN.resolveReviewerConfig(baseEnv);

  const unsetEnv = REVIEW_DRY_RUN.buildReviewerEnv(config, null, baseEnv);
  assert.equal(unsetEnv.AGENTIC_CODE_REVIEWERS_VERBOSE, 'true');

  for (const blank of ['', '   ']) {
    const blankEnv = REVIEW_DRY_RUN.buildReviewerEnv(config, null, {
      ...baseEnv,
      AGENTIC_CODE_REVIEWERS_VERBOSE: blank,
    });
    assert.equal(
      blankEnv.AGENTIC_CODE_REVIEWERS_VERBOSE,
      'true',
      `blank verbose value ${JSON.stringify(blank)} must fall back to exact value true`,
    );
  }

  for (const explicit of ['false', '0']) {
    const explicitEnv = REVIEW_DRY_RUN.buildReviewerEnv(config, null, {
      ...baseEnv,
      AGENTIC_CODE_REVIEWERS_VERBOSE: explicit,
    });
    assert.equal(explicitEnv.AGENTIC_CODE_REVIEWERS_VERBOSE, explicit);
  }
});

test('AC7: dry-run passes verbose=true to the runner when unset, matching CI var-or-true', () => {
  const workflow = fs.readFileSync(WORKFLOW, 'utf8');
  const ciVerbose = workflow.match(
    /AGENTIC_CODE_REVIEWERS_VERBOSE:\s*\$\{\{\s*vars\.AGENTIC_CODE_REVIEWERS_VERBOSE\s*\|\|\s*'([^']+)'\s*\}\}/,
  );
  assert.ok(ciVerbose, 'workflow must define AGENTIC_CODE_REVIEWERS_VERBOSE from repo var with a default');
  assert.equal(ciVerbose[1], 'true');

  const verboseAssignments = workflow
    .split(/\r?\n/)
    .filter((line) => /^\s*AGENTIC_CODE_REVIEWERS_VERBOSE\s*:/.test(line));
  assert.ok(verboseAssignments.length >= 1, 'workflow must assign AGENTIC_CODE_REVIEWERS_VERBOSE at least once');
  for (const line of verboseAssignments) {
    assert.match(
      line,
      /\$\{\{\s*vars\.AGENTIC_CODE_REVIEWERS_VERBOSE\s*\|\|\s*'true'\s*\}\}/,
      `unexpected verbose assignment: ${line.trim()}`,
    );
  }

  const stubs = createStubs();
  const repo = createTempRepo();
  try {
    const defaultResult = runDryRun(stubs, repo, {
      AGENTIC_CODE_REVIEWERS_TARGET_BRANCH: 'refs/heads/master',
      SDW_REVIEW_TEST_GH_FAIL: '1',
    });
    assert.equal(defaultResult.status, 0, `dry-run failed: ${defaultResult.stderr}`);
    assert.equal(readBashLog(stubs.bashLog).env.VERBOSE, 'true');

    const explicitResult = runDryRun(stubs, repo, {
      AGENTIC_CODE_REVIEWERS_TARGET_BRANCH: 'refs/heads/master',
      AGENTIC_CODE_REVIEWERS_VERBOSE: 'false',
      SDW_REVIEW_TEST_GH_FAIL: '1',
    });
    assert.equal(explicitResult.status, 0, `dry-run failed: ${explicitResult.stderr}`);
    assert.equal(readBashLog(stubs.bashLog).env.VERBOSE, 'false');
  } finally {
    cleanup([stubs.dir, repo]);
  }
});

test(
  'AC8: parity suite passes on a supported Node without network access to the review runner',
  { skip: process.env.SDW_REVIEW_PARITY_NESTED === '1' },
  () => {
    assert.ok(
      satisfiesRange(process.versions.node, '>=22.20.0'),
      `parity suite must run on a supported Node (>=22.20.0), got ${process.versions.node}`,
    );
    assert.equal(fs.readFileSync(path.join(REPO_ROOT, '.nvmrc'), 'utf8').trim(), '22');

    const pkg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8'));
    assert.equal(pkg.engines.node, '>=22.20.0');
    assert.equal(pkg.scripts.test, 'node --test tests/*.test.cjs');

    const nestedEnv = cleanBaseEnv();
    nestedEnv.SDW_REVIEW_PARITY_NESTED = '1';
    nestedEnv.HTTP_PROXY = 'http://127.0.0.1:9';
    nestedEnv.HTTPS_PROXY = 'http://127.0.0.1:9';
    nestedEnv.NO_PROXY = '';

    const result = spawnSync(process.execPath, ['--test', __filename], {
      cwd: REPO_ROOT,
      env: nestedEnv,
      encoding: 'utf8',
      timeout: 60000,
    });
    assert.equal(
      result.status,
      0,
      `parity suite must pass on a supported Node offline:\n${result.stdout || ''}\n${result.stderr || ''}`,
    );
  },
);
