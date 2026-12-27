#!/usr/bin/env node
'use strict';

// Per-role CLI dispatcher (spec 00411): executes one role dispatch envelope
// per invocation against the role's configured agent CLI, reusing
// harness_adapters.cjs command shapes and a sanitized child environment.
// Node.js built-ins only; no shell interpolation of prompt content.

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const harnessAdapters = require('./harness_adapters.cjs');

const LLM_ROLES = ['implement', 'test', 'judge', 'reviewer', 'fixer', 'ship', 'retro', 'refine'];
const DEFAULT_TIMEOUT_MS = 1800000;
const PREFLIGHT_PROBE_TIMEOUT_MS = 3000;

// Canonical agent -> CLI binary on PATH (spec 00411 settled decision 2).
const AGENT_BINARIES = {
  antigravity: 'agy',
  opencode: 'opencode',
  dsh: 'dsh',
  'claude-code': 'claude',
  claude: 'claude',
  cursor: 'agent',
  muse: 'muse'
};
// Agents with no external CLI subprocess: host-native instruction mode only.
const NO_CLI_AGENTS = new Set(['generic', 'cursor-sdk', 'auto']);

const AGY_ROLE_MODES = {
  judge: 'plan',
  reviewer: 'plan',
  implement: 'accept-edits',
  test: 'accept-edits',
  fixer: 'accept-edits'
};
const ENV_ALLOWLIST = ['PATH', 'HOME', 'USERPROFILE', 'TEMP', 'TMP', 'LANG', 'LC_ALL', 'SystemRoot', 'COMSPEC', 'PATHEXT', 'NODE_OPTIONS'];
const ENV_PREFIXES = ['OPENCODE_', 'ANTIGRAVITY_', 'AGY_', 'CLAUDE_', 'CURSOR_', 'MUSE_', 'DSH_'];

const TASK_ROLE_TO_LLM_ROLE = {
  implementation: 'implement', implement: 'implement', implementation_worker: 'implement',
  test_author: 'test', test: 'test',
  conformance_judge: 'judge', judge: 'judge',
  code_reviewer: 'reviewer', reviewer: 'reviewer',
  review_fixer: 'fixer', fixer: 'fixer',
  ship: 'ship', retro: 'retro', refine: 'refine', refiner: 'refine'
};

function taskRoleToLlmRole(role) {
  if (!role || typeof role !== 'string') return null;
  const normalized = role.trim().toLowerCase();
  return TASK_ROLE_TO_LLM_ROLE[normalized] || null;
}

function normalizeAgent(agent) {
  if (typeof agent !== 'string' || !agent.trim()) return null;
  const trimmed = agent.trim().toLowerCase();
  const canonical = harnessAdapters.resolveCanonicalAdapter(trimmed);
  if (canonical) return canonical;
  if (trimmed === 'claude') return 'claude-code';
  return trimmed;
}

function agentBinaryFor(agent) {
  const canonical = normalizeAgent(agent);
  if (!canonical || NO_CLI_AGENTS.has(canonical)) return null;
  return AGENT_BINARIES[canonical] || null;
}

function isExecutableFile(file) {
  try {
    const stat = fs.statSync(file);
    if (!stat.isFile()) return false;
    if (process.platform === 'win32') return true;
    return (stat.mode & 0o111) !== 0;
  } catch (_) {
    return false;
  }
}

function findBinaryOnPath(binary, env) {
  if (!binary || typeof binary !== 'string') return null;
  const effectiveEnv = env && typeof env === 'object' ? env : process.env;
  if (binary.includes('/') || binary.includes('\\')) {
    const candidate = path.resolve(binary);
    return isExecutableFile(candidate) ? candidate : null;
  }
  const pathValue = effectiveEnv.PATH || effectiveEnv.Path || '';
  for (const dir of String(pathValue).split(path.delimiter)) {
    if (!dir) continue;
    const candidate = path.join(dir, binary);
    if (isExecutableFile(candidate)) return candidate;
  }
  return null;
}

function sanitizedEnv(env, agent) {
  const source = env && typeof env === 'object' ? env : process.env;
  const out = {};
  for (const key of ENV_ALLOWLIST) {
    if (source[key] !== undefined) out[key] = source[key];
  }
  for (const key of Object.keys(source)) {
    if (ENV_PREFIXES.some((prefix) => key.startsWith(prefix)) && source[key] !== undefined) {
      out[key] = source[key];
    }
  }
  delete out.NODE_TEST_CONTEXT;
  return out;
}

function loadConfigAtRoot(root) {
  const resolvedRoot = root ? path.resolve(root) : process.cwd();
  const configFile = path.join(resolvedRoot, '.sdw', 'config.json');
  try {
    const parsed = JSON.parse(fs.readFileSync(configFile, 'utf8'));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch (_) {
    return {};
  }
}

function resolveRoleAgent(role, config, env) {
  try {
    const llmMod = require('../../sdw-config/scripts/llm_config.cjs');
    if (llmMod && typeof llmMod.resolveRoleConfig === 'function') {
      const resolved = llmMod.resolveRoleConfig(config || {}, role, { env: env || process.env });
      if (resolved && resolved.agent) {
        return {
          agent: normalizeAgent(resolved.agent) || resolved.agent,
          model: resolved.model || null,
          effort: resolved.effort || null
        };
      }
    }
  } catch (_) {}
  return { agent: null, model: null, effort: null };
}

function probeRunnable(binaryPath, env, options = {}) {
  if (typeof options.probe === 'function') return options.probe(binaryPath);
  const result = spawnSync(binaryPath, ['--version'], {
    encoding: 'utf8',
    timeout: options.probeTimeoutMs || PREFLIGHT_PROBE_TIMEOUT_MS,
    env: sanitizedEnv(env, null)
  });
  if (result.error) {
    if (result.error.code === 'ETIMEDOUT') return false;
    return false;
  }
  return true;
}

function runPreflight(options = {}) {
  const root = options.root ? path.resolve(options.root) : process.cwd();
  const env = options.env && typeof options.env === 'object' ? options.env : process.env;
  const config = options.config && typeof options.config === 'object'
    ? options.config
    : loadConfigAtRoot(root);
  if (config.enableMultiAgent !== true && !options.force) {
    return { ok: true, skipped: true, enableMultiAgent: false, checked: [], failures: [] };
  }
  const requested = Array.isArray(options.roles) && options.roles.length > 0
    ? options.roles.map((r) => String(r).trim()).filter(Boolean)
    : [...LLM_ROLES];
  const checked = [];
  const failures = [];
  for (const role of requested) {
    const resolved = resolveRoleAgent(role, config, env);
    const agent = normalizeAgent(resolved.agent) || resolved.agent || 'generic';
    const binary = agentBinaryFor(agent);
    if (!binary) {
      checked.push({ role, agent, binary: null, ok: true, skipped: true });
      continue;
    }
    const binaryPath = findBinaryOnPath(binary, env);
    if (!binaryPath) {
      failures.push({
        role, agent, binary, ok: false,
        reason: `role "${role}" agent "${agent}" CLI "${binary}" is missing or unrunnable (not found executable on PATH)`
      });
      checked.push({ role, agent, binary, ok: false });
      continue;
    }
    const runnable = probeRunnable(binaryPath, env, options);
    if (!runnable) {
      failures.push({
        role, agent, binary, ok: false,
        reason: `role "${role}" agent "${agent}" CLI "${binary}" is missing or unrunnable (probe failed at ${binaryPath})`
      });
      checked.push({ role, agent, binary, binaryPath, ok: false });
      continue;
    }
    checked.push({ role, agent, binary, binaryPath, model: resolved.model, effort: resolved.effort, ok: true });
  }
  return { ok: failures.length === 0, skipped: false, enableMultiAgent: true, checked, failures };
}

function formatPreflightFailure(failure) {
  return failure && failure.reason ? failure.reason : String(failure || 'pre-flight failed');
}

function buildDispatchArgv(opts = {}) {
  const agent = normalizeAgent(opts.agent);
  const binary = agentBinaryFor(agent);
  if (!agent || !binary) return null;
  const model = typeof opts.model === 'string' && opts.model.trim() && opts.model.trim() !== 'current'
    ? opts.model.trim() : null;
  const effort = typeof opts.effort === 'string' && harnessAdapters.VALID_EFFORTS.includes(opts.effort.trim().toLowerCase())
    ? opts.effort.trim().toLowerCase() : null;
  const promptText = opts.promptText || '';
  const llmRole = taskRoleToLlmRole(opts.role) || opts.role || null;
  const timeoutMs = Number(opts.timeoutMs) > 0 ? Math.ceil(Number(opts.timeoutMs)) : 0;
  switch (agent) {
    case 'antigravity': {
      const modelHasEffortSuffix = Boolean(model && /-(?:none|low|medium|high|xhigh|max)$/.test(model));
      const argv = ['-p', promptText, '--disable-slash-commands'];
      const mode = llmRole && AGY_ROLE_MODES[llmRole] ? AGY_ROLE_MODES[llmRole] : null;
      if (mode) argv.push('--mode', mode);
      if (model) argv.push('--model', model);
      if (effort && !modelHasEffortSuffix && effort !== 'default') argv.push('--effort', effort);
      if (timeoutMs > 0) argv.push('--print-timeout', `${Math.ceil(timeoutMs / 1000)}s`);
      return { binary, argv };
    }
    case 'opencode': {
      const argv = ['run', '--auto'];
      if (model) {
        const encodedModel = effort && effort !== 'default' && !model.includes('#')
          ? `${model}#${effort}`
          : model;
        argv.push('-m', encodedModel);
      }
      argv.push(promptText);
      return { binary, argv };
    }
    case 'dsh':
      return { binary, argv: ['headless', promptText] };
    case 'claude-code':
    case 'claude': {
      const argv = ['-p', promptText];
      if (model) argv.push('--model', model);
      return { binary, argv };
    }
    case 'cursor': {
      const argv = ['-p', '--trust', '--force'];
      if (model) argv.push('--model', model);
      argv.push(promptText);
      return { binary, argv };
    }
    case 'muse': {
      const argv = ['exec'];
      if (model) argv.push('--model', model);
      if (effort && effort !== 'default') argv.push('--reasoning-effort', effort);
      argv.push(promptText);
      return { binary, argv };
    }
    default:
      return null;
  }
}

function quoteShellValue(value) {
  return `"${String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\$/g, '\\$').replace(/`/g, '\\`')}"`;
}

function defaultRunnerScriptPath() {
  return path.join(__dirname, 'sdw_runner.cjs');
}

function buildDispatchCommand(opts = {}) {
  const scriptPath = opts.scriptPath || defaultRunnerScriptPath();
  const parts = [`node ${quoteShellValue(scriptPath)} dispatch`];
  const pushFlag = (flag, value) => {
    if (value !== undefined && value !== null && String(value).trim()) {
      parts.push(`${flag} ${quoteShellValue(value)}`);
    }
  };
  pushFlag('--role', opts.role);
  pushFlag('--agent', opts.agent);
  pushFlag('--model', opts.model);
  pushFlag('--effort', opts.effort);
  pushFlag('--prompt', opts.promptFile || opts.prompt);
  pushFlag('--cwd', opts.cwd);
  if (Number(opts.timeoutMs) > 0) parts.push(`--timeout ${Math.ceil(Number(opts.timeoutMs))}`);
  parts.push('--json');
  return parts.join(' ');
}

function dispatchEnvelope(options = {}) {
  const startedAt = Date.now();
  const env = options.env && typeof options.env === 'object' ? options.env : process.env;
  const root = options.root ? path.resolve(options.root) : process.cwd();
  const role = options.role ? String(options.role).trim() : null;
  const agent = normalizeAgent(options.agent);
  const cwdRaw = options.cwd ? String(options.cwd) : root;
  const cwd = path.resolve(root, cwdRaw);
  const promptRaw = options.promptFile || options.prompt || null;
  const base = { role, agent, cwd, promptFile: promptRaw ? path.resolve(root, String(promptRaw)) : null, timeoutMs: Number(options.timeoutMs) > 0 ? Number(options.timeoutMs) : DEFAULT_TIMEOUT_MS };
  const fail = (error) => ({
    ...base, ok: false, status: 'failed', exitCode: 1, timedOut: false,
    stdout: '', stderr: error, error, durationMs: Date.now() - startedAt
  });
  if (!role) return fail('dispatch requires --role.');
  if (!promptRaw) return fail('dispatch requires --prompt <file>.');
  if (!agent) return fail(`dispatch requires a known --agent (got "${options.agent || ''}").`);
  const binary = agentBinaryFor(agent);
  if (!binary) return fail(`dispatch agent "${agent}" has no external CLI binary to spawn.`);
  if (!fs.existsSync(base.promptFile) || !fs.statSync(base.promptFile).isFile()) {
    return fail(`dispatch prompt file not found: "${base.promptFile}".`);
  }
  let cwdStat = null;
  try { cwdStat = fs.statSync(cwd); } catch (_) {}
  if (!cwdStat || !cwdStat.isDirectory()) return fail(`dispatch cwd not found: "${cwd}".`);

  let model = options.model || null;
  let effort = options.effort || null;
  if ((!model || !effort) && options.config) {
    try {
      const resolved = harnessAdapters.resolveDispatchModel(
        { role, model: model || undefined, effort: effort || undefined }, { config: options.config, env });
      if (!model) model = resolved.model;
      if (!effort) effort = resolved.effort;
    } catch (_) {}
  }
  const promptText = `Read ${base.promptFile} and execute it exactly as written, then report back per its report contract.`;
  const built = buildDispatchArgv({ agent, role, model, effort, promptText, timeoutMs: base.timeoutMs });
  if (!built) return fail(`dispatch agent "${agent}" has no external CLI binary to spawn.`);
  const binaryPath = findBinaryOnPath(built.binary, env);
  if (!binaryPath) {
    return { ...base, model, effort, binary: built.binary, commandArgs: built.argv, ok: false, status: 'failed', exitCode: 1, timedOut: false, stdout: '', stderr: `dispatch CLI "${built.binary}" for agent "${agent}" is missing or unrunnable on PATH.`, error: `dispatch CLI "${built.binary}" for agent "${agent}" is missing or unrunnable on PATH.`, durationMs: Date.now() - startedAt };
  }
  const spawnFn = typeof options.spawnSync === 'function' ? options.spawnSync : spawnSync;
  const result = spawnFn(binaryPath, built.argv, {
    cwd, env: sanitizedEnv(env, agent), timeout: base.timeoutMs, encoding: 'utf8', maxBuffer: 10 * 1024 * 1024
  });
  const timedOut = Boolean(result && result.error && result.error.code === 'ETIMEDOUT');
  const exitCode = timedOut ? 1 : (result && typeof result.status === 'number' ? result.status : 1);
  const stderr = String((result && result.stderr) || '').trim();
  const error = result && result.error
    ? (timedOut ? `dispatch timed out after ${base.timeoutMs}ms.` : result.error.message)
    : null;
  return {
    ...base, model, effort, binary: built.binary, binaryPath, commandArgs: built.argv,
    ok: exitCode === 0 && !error,
    status: exitCode === 0 && !error ? 'completed' : 'failed',
    exitCode, timedOut,
    stdout: String((result && result.stdout) || ''),
    stderr,
    error,
    durationMs: Date.now() - startedAt
  };
}

const runCli = dispatchEnvelope;

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--json') args.json = true;
    else if (arg.startsWith('--')) {
      const eq = arg.indexOf('=');
      if (eq > 2) {
        args[arg.slice(2, eq)] = arg.slice(eq + 1);
      } else {
        const key = arg.slice(2);
        const next = argv[i + 1];
        if (next === undefined || String(next).startsWith('--')) args[key] = true;
        else { args[key] = next; i += 1; }
      }
    } else args._.push(arg);
  }
  return args;
}

function main(argv = process.argv.slice(2), options = {}) {
  const args = parseArgs(argv);
  const subcommand = args._[0] || (args.role || args.agent ? 'dispatch' : null);
  const root = args.root ? path.resolve(String(args.root)) : process.cwd();
  const env = options.env || process.env;
  if (!subcommand || subcommand === '--help' || subcommand === '-h' || subcommand === 'help') {
    console.log([
      'Usage:',
      '  node sdw_runner.cjs preflight [--roles <csv>] [--root <dir>] [--json]',
      '  node sdw_runner.cjs dispatch --role <role> --agent <agent> [--model <m>] [--effort <e>] --prompt <file> --cwd <dir> [--timeout <ms>] [--json]'
    ].join('\n'));
    return subcommand ? 0 : 1;
  }
  if (subcommand === 'preflight') {
    const roles = args.roles ? String(args.roles).split(',').map((s) => s.trim()).filter(Boolean) : undefined;
    const result = runPreflight({ root, roles: roles && roles.length ? roles : undefined, env, force: args.force === true, config: options.config });
    if (args.json) {
      console.log(JSON.stringify(result, null, 2));
    } else if (result.ok) {
      console.log(result.skipped ? 'Pre-flight skipped (enableMultiAgent is false).' : `Pre-flight passed for ${result.checked.length} role(s).`);
      for (const c of result.checked) console.log(`  ${c.role}: ${c.agent}${c.binary ? ` (${c.binary})` : ''} ok`);
    }
    if (!result.ok) {
      for (const f of result.failures) console.error(`Error: ${formatPreflightFailure(f)}`);
      return 1;
    }
    return 0;
  }
  if (subcommand === 'dispatch') {
    const timeoutRaw = args.timeoutMs || args.timeout || args['timeout-ms'];
    const timeoutMs = timeoutRaw !== undefined && Number(timeoutRaw) > 0 ? Number(timeoutRaw) : DEFAULT_TIMEOUT_MS;
    const result = dispatchEnvelope({
      role: args.role, agent: args.agent, model: args.model, effort: args.effort,
      promptFile: args.prompt, cwd: args.cwd || root, root, timeoutMs, env,
      config: options.config, spawnSync: options.spawnSync
    });
    if (args.json) {
      console.log(JSON.stringify(result, null, 2));
    } else {
      if (result.stdout) process.stdout.write(result.stdout.endsWith('\n') ? result.stdout : `${result.stdout}\n`);
      if (result.stderr) console.error(result.stderr);
      if (!result.ok && result.error) console.error(`Error: ${result.error}`);
    }
    return result.ok ? 0 : 1;
  }
  console.error(`Error: unknown subcommand "${subcommand}". Expected preflight or dispatch.`);
  return 1;
}

if (require.main === module) {
  process.exit(main());
}

module.exports = {
  LLM_ROLES,
  AGENT_BINARIES,
  DEFAULT_TIMEOUT_MS,
  normalizeAgent,
  taskRoleToLlmRole,
  agentBinaryFor,
  findBinaryOnPath,
  sanitizedEnv,
  runPreflight,
  formatPreflightFailure,
  buildDispatchArgv,
  buildDispatchCommand,
  dispatchEnvelope,
  runCli,
  parseArgs,
  main
};
