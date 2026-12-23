'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const REVIEWER_BASE_URL = 'https://raw.githubusercontent.com/jpolvora/agentic-code-reviewers';
const REVIEWER_DEFAULT_REF = 'release';
const DEFAULT_ENGINE = 'opencode-v2';
const DEFAULT_MODEL = 'opencode-go/beam-contributor';
const DEFAULT_VARIANT = 'max';
const DEFAULT_TIMEOUT_MS = '180000';
const DEFAULT_MAX_ROUNDS = '20';
const DEFAULT_TARGET_BRANCH = 'refs/heads/master';
const PINNED_OPENCODE_V2_VERSION = '2.5.1';
const EXTRA_EXCLUDES = '.sdw/state/**';
const INCLUDE_PATTERNS = '**/*.md,**/*.yml,**/*.yaml,**/*.json,**/*.js,**/*.ts,**/*.cjs,**/*.sh';
const SCORE_MIN = '5';
const REPO_ROOT = path.resolve(__dirname, '..');

function resolveReviewerConfig(env = process.env) {
  const requestedEngine = String(env.AGENTIC_CODE_REVIEWERS_ENGINE || DEFAULT_ENGINE).trim() || DEFAULT_ENGINE;
  let engine;
  if (requestedEngine === 'cursor' || requestedEngine === 'cursor-sdk') {
    engine = 'cursor-sdk';
  } else if (requestedEngine === 'opencode') {
    engine = 'opencode';
  } else if (requestedEngine === 'opencode-v2' || requestedEngine === 'opencode2' || requestedEngine === 'opencode-2') {
    engine = 'opencode-v2';
  } else {
    throw new Error(
      `Invalid AGENTIC_CODE_REVIEWERS_ENGINE: "${requestedEngine}". Accepted values: opencode-v2 (default), opencode, cursor-sdk.`,
    );
  }
  const model = String(env.AGENTIC_CODE_REVIEWERS_MODEL || DEFAULT_MODEL).trim() || DEFAULT_MODEL;
  const variant = String(env.AGENTIC_CODE_REVIEWERS_VARIANT || DEFAULT_VARIANT).trim() || DEFAULT_VARIANT;
  const targetBranch =
    String(env.AGENTIC_CODE_REVIEWERS_TARGET_BRANCH || DEFAULT_TARGET_BRANCH).trim() || DEFAULT_TARGET_BRANCH;
  const sourceBranch = String(env.AGENTIC_CODE_REVIEWERS_SOURCE_BRANCH || '').trim();
  const ref = String(env.AGENTIC_CODE_REVIEWERS_REF || REVIEWER_DEFAULT_REF).trim() || REVIEWER_DEFAULT_REF;
  if (!/^[A-Za-z0-9._/-]+$/.test(ref) || ref.includes('..')) {
    throw new Error(`Invalid AGENTIC_CODE_REVIEWERS_REF: "${ref}".`);
  }
  const sha256 = String(env.AGENTIC_CODE_REVIEWERS_SHA256 || '').trim();
  const credential = engine === 'cursor-sdk' ? 'CURSOR_API_KEY' : 'OPENCODE_API_KEY';
  if (!String(env[credential] || '').trim()) {
    throw new Error(`${credential} is required for reviewer engine ${engine}`);
  }
  return { requestedEngine, engine, model, variant, targetBranch, sourceBranch, ref, sha256 };
}

function resolvePrBaseTargetBranch(env = process.env, cwd = process.cwd()) {
  try {
    const branchResult = spawnSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], {
      cwd,
      env,
      encoding: 'utf8',
      windowsHide: true,
    });
    if (branchResult.error || branchResult.status !== 0) return null;
    const headBranch = String(branchResult.stdout || '').trim();
    if (!headBranch || headBranch === 'HEAD') return null;

    const prResult = spawnSync(
      'gh',
      ['pr', 'view', headBranch, '--json', 'baseRefName', '--jq', '.baseRefName'],
      { cwd, env, encoding: 'utf8', windowsHide: true },
    );
    if (prResult.error || prResult.status !== 0) return null;
    const baseRefName = String(prResult.stdout || '').trim();
    if (!baseRefName || !/^[A-Za-z0-9._/-]+$/.test(baseRefName) || baseRefName.includes('..')) return null;
    return baseRefName.startsWith('refs/heads/') ? baseRefName : `refs/heads/${baseRefName}`;
  } catch {
    return null;
  }
}

function resolveReviewerUrl(config) {
  return `${REVIEWER_BASE_URL}/${config.ref}/run.sh`;
}

function buildReviewerArgs(config) {
  const args = [
    '--engine', config.engine,
    '--model', config.model,
    '--variant', config.variant,
    '--dry-run',
    '--stack', 'Custom',
    '--target-branch', config.targetBranch,
    '--custom-prompt', '.github/agentic-code-reviewers-prompt.md',
    '--score-min', SCORE_MIN,
    '--include-patterns', INCLUDE_PATTERNS,
  ];
  if (config.sourceBranch) {
    args.push('--source-branch', config.sourceBranch);
  }
  return args;
}

function readVersion(binary) {
  const result = spawnSync(binary, ['--version'], { encoding: 'utf8', windowsHide: true });
  if (result.error || result.status !== 0) return '';
  const match = String(result.stdout || '').match(/\d+\.\d+\.\d+/);
  return match ? match[0] : '';
}

function resolvePinnedOpencodeV2(env = process.env) {
  const explicit = String(
    env.AGENTIC_CODE_REVIEWERS_OPENCODE_V2_BIN || env.AGENTIC_CODE_REVIEWERS_OPENCODE_BIN || '',
  ).trim();
  if (explicit) {
    if (!fs.existsSync(explicit)) {
      throw new Error(`AGENTIC_CODE_REVIEWERS_OPENCODE_V2_BIN does not exist: ${explicit}`);
    }
    return { bin: explicit, shimDir: null, version: readVersion(explicit) };
  }

  let packagePath;
  try {
    packagePath = require.resolve('@opencode/cli/package.json');
  } catch {
    throw new Error('@opencode/cli is not installed. Run `npm install` before `npm run review:dry`.');
  }

  const bin = path.join(path.dirname(packagePath), 'bin', 'opencode.exe');
  if (!fs.existsSync(bin)) {
    throw new Error(`Pinned OpenCode 2 binary not found at ${bin}. Run \`npm install\` again.`);
  }

  const version = readVersion(bin);
  if (version !== PINNED_OPENCODE_V2_VERSION) {
    throw new Error(
      `Expected OpenCode ${PINNED_OPENCODE_V2_VERSION}, found ${version || 'unknown'}. ` +
        'Run `npm install` or set AGENTIC_CODE_REVIEWERS_OPENCODE_V2_BIN explicitly.',
    );
  }

  return { bin, shimDir: ensureOpencodeShim(bin), version };
}

function ensureOpencodeShim(bin) {
  const shimDir = path.join(REPO_ROOT, 'node_modules', '.cache', `sdw-opencode-${PINNED_OPENCODE_V2_VERSION}`, 'bin');
  fs.mkdirSync(shimDir, { recursive: true });

  const shimNames = process.platform === 'win32' ? ['opencode2.exe', 'opencode.exe'] : ['opencode2', 'opencode'];
  for (const name of shimNames) {
    const shim = path.join(shimDir, name);
    if (fs.existsSync(shim)) continue;
    if (process.platform === 'win32') {
      try {
        fs.linkSync(bin, shim);
      } catch {
        fs.copyFileSync(bin, shim);
      }
    } else {
      fs.symlinkSync(path.relative(shimDir, bin), shim);
    }
  }
  return shimDir;
}

function buildReviewerEnv(config, pinned, env = process.env) {
  const next = {
    ...env,
    AGENTIC_CODE_REVIEWERS_EXTRA_EXCLUDE_PATTERNS: EXTRA_EXCLUDES,
    AGENTIC_CODE_REVIEWERS_TIMEOUT_MS:
      String(env.AGENTIC_CODE_REVIEWERS_TIMEOUT_MS || '').trim() || DEFAULT_TIMEOUT_MS,
    AGENTIC_CODE_REVIEWERS_MAX_ROUNDS:
      String(env.AGENTIC_CODE_REVIEWERS_MAX_ROUNDS || '').trim() || DEFAULT_MAX_ROUNDS,
    AGENTIC_CODE_REVIEWERS_VERBOSE:
      String(env.AGENTIC_CODE_REVIEWERS_VERBOSE || '').trim() || 'true',
  };
  if (pinned) {
    next.AGENTIC_CODE_REVIEWERS_OPENCODE_V2_BIN = pinned.bin;
    if (pinned.shimDir) {
      next.PATH = `${pinned.shimDir}${path.delimiter}${env.PATH || ''}`;
    }
  }
  return next;
}

function run() {
  const config = resolveReviewerConfig();
  if (!String(process.env.AGENTIC_CODE_REVIEWERS_TARGET_BRANCH || '').trim()) {
    const prTargetBranch = resolvePrBaseTargetBranch();
    if (prTargetBranch) config.targetBranch = prTargetBranch;
  }
  const pinned = config.engine === 'opencode-v2' ? resolvePinnedOpencodeV2() : null;
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-review-'));
  const runnerPath = path.join(tempRoot, 'run.sh');
  try {
    const reviewerUrl = resolveReviewerUrl(config);
    const download = spawnSync('curl', ['-fsSL', reviewerUrl, '-o', runnerPath], { stdio: 'inherit' });
    if (download.error) throw download.error;
    if (download.status !== 0) return download.status || 1;
    if (config.sha256) {
      const crypto = require('crypto');
      const digest = crypto.createHash('sha256').update(fs.readFileSync(runnerPath)).digest('hex');
      if (digest !== config.sha256.toLowerCase()) {
        throw new Error(`Reviewer script checksum mismatch for ref "${config.ref}".`);
      }
    }

    if (config.engine !== 'opencode-v2') {
      // The v2 runner configures the opencode-go provider itself; the legacy
      // engines still need the plain 'opencode' provider patched in.
      let runnerContent = fs.readFileSync(runnerPath, 'utf8');
      runnerContent = runnerContent.replace(
        /'opencode-go':\s*\{\s*type:\s*'api',\s*key:\s*process\.env\.OPENCODE_API_KEY\s*\|\|\s*''\s*\},?/,
        "'opencode': { type: 'api', key: process.env.OPENCODE_API_KEY || '' },\n  'opencode-go': { type: 'api', key: process.env.OPENCODE_API_KEY || '' },"
      );
      if (!runnerContent.includes("'opencode': {")) {
        throw new Error("Failed to patch opencode provider into agentic-code-reviewers run.sh");
      }
      fs.writeFileSync(runnerPath, runnerContent);
    }

    if (pinned) {
      process.stdout.write(`Reviewer engine: ${config.engine} (OpenCode ${pinned.version})\n`);
      process.stdout.write(`Reviewer model:  ${config.model} (variant: ${config.variant})\n`);
    }

    const review = spawnSync('bash', [runnerPath, ...buildReviewerArgs(config)], {
      cwd: REPO_ROOT,
      stdio: 'inherit',
      env: buildReviewerEnv(config, pinned),
    });
    if (review.error) throw review.error;
    return review.status || 0;
  } finally {
    if (fs.existsSync(tempRoot)) fs.rmSync(tempRoot, { recursive: true });
  }
}

module.exports = {
  buildReviewerArgs,
  buildReviewerEnv,
  resolveReviewerConfig,
  resolveReviewerUrl,
  resolvePinnedOpencodeV2,
  resolvePrBaseTargetBranch,
  run,
};

if (require.main === module) {
  try {
    process.exitCode = run();
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  }
}
