'use strict';

// Shared test helper for the 2-tier harness testing split (spec 00406).
//
// Tier 1 (deterministic contract tests): pin the harness explicitly with
// `pinHarness(config, adapter)` and spawn/detect with `pinHarnessEnv(...)` /
// `cleanHarnessEnv(...)`, so ambient host markers (ANTIGRAVITY_* / OPENCODE_*
// env vars, installed `agy`/`opencode` CLIs, ~/.gemini or ~/.dsh markers)
// can never leak into a fixture and cause host-dependent false failures.
// An explicit `harness.adapter` (not "auto") already overrides env detection
// in production (`sdw-config check`, `sdw-run`); pinning plus a cleaned env
// makes that isolation complete and identical on every host.
//
// Tier 2 (live external CLI tests): gate with `skipUnlessLiveHarness(t, ...)`;
// the test skips cleanly via `t.skip(...)` unless `SDW_HARNESS_LIVE=<adapter>`
// is set AND the target CLI is resolvable (`hasLiveHarnessCli`).
//
// Test-only module: never import from shipped code under `skills/`.
// Node.js built-ins only (zero runtime dependencies, spec 00406 AC4).

const fs = require('node:fs');
const path = require('node:path');

// Canonical adapter ids mirroring the production registry in
// `skills/sdw-run/scripts/harness_adapters.cjs` (kept in sync by a parity
// assertion in tests/sdw_harness_adapters.test.cjs), plus the "auto" sentinel.
const CANONICAL_ADAPTERS = [
  'antigravity', 'dsh', 'claude-code', 'cursor-sdk', 'cursor', 'opencode', 'muse', 'generic'
];
const ADAPTER_ALIASES = {
  agy: 'antigravity',
  'deepseek-harness': 'dsh',
  claude: 'claude-code',
  'cursor-sdk-engine': 'cursor-sdk',
  'cursor-cli': 'cursor',
  grok: 'cursor',
  opencode2: 'opencode',
  'meta-muse': 'muse',
  unknown: 'generic'
};

// Env keys that make production `detectHarness()` pick a host harness:
// every adapter env prefix, the bare `OPENCODE` opt-in flag, and `AI_AGENT`.
const HARNESS_ENV_PREFIXES = [
  'ANTIGRAVITY_', 'AGY_', 'CLAUDE_', 'CLAUDECODE', 'CURSOR_', 'GROK_', 'OPENCODE_', 'MUSE_', 'DSH_'
];
const HARNESS_ENV_KEYS = new Set(['OPENCODE', 'AI_AGENT']);

// Canonical session marker per adapter for env pinning. `generic`/`auto`
// intentionally set none (detection falls back to generic on a clean env).
const PINNED_ENV_MARKERS = {
  antigravity: { ANTIGRAVITY_CONVERSATION_ID: 'pinned-antigravity' },
  dsh: { DSH_USER_AGENT_SUFFIX: 'dsh-profile/headless' },
  'claude-code': { CLAUDE_CODE: '1' },
  'cursor-sdk': { CURSOR_SDK_TOKEN: 'pinned-cursor-sdk' },
  cursor: { CURSOR_PROJECT_DIR: '/pinned-cursor' },
  opencode: { OPENCODE_SESSION_ID: 'pinned-opencode' },
  muse: { MUSE_SESSION_ID: 'pinned-muse' },
  generic: {},
  auto: {}
};

// Live CLI binary per adapter (Tier 2). Adapters without a CLI return false.
const LIVE_CLI_BY_ADAPTER = {
  antigravity: 'agy',
  dsh: 'dsh',
  'claude-code': 'claude',
  cursor: 'agent',
  opencode: 'opencode',
  muse: 'muse'
};

function resolveCanonicalAdapter(adapter) {
  if (typeof adapter !== 'string') return null;
  const name = adapter.trim().toLowerCase();
  if (!name) return null;
  if (name === 'auto') return 'auto';
  if (CANONICAL_ADAPTERS.includes(name)) return name;
  return ADAPTER_ALIASES[name] || null;
}

function requireCanonicalAdapter(adapter) {
  const canonical = resolveCanonicalAdapter(adapter);
  if (!canonical) {
    throw new Error(
      `unknown harness adapter "${adapter}" (expected "auto" or one of: ${CANONICAL_ADAPTERS.join(', ')})`
    );
  }
  return canonical;
}

function isHarnessEnvKey(key) {
  return HARNESS_ENV_KEYS.has(key) || HARNESS_ENV_PREFIXES.some((prefix) => key.startsWith(prefix));
}

// Config-like inputs carry SDW config keys; env-like inputs carry process env
// keys. `pinHarness` accepts either (spec 00406 step 2); prefer the explicit
// `pinHarnessEnv` / `cleanHarnessEnv` for env objects at call sites.
const CONFIG_KEYS = [
  'harness', 'activeProfile', 'profiles', 'specsDir', 'stateDir',
  'llmConfig', 'availableModels', 'scoring', 'codeReview', 'scmProvider'
];
const ENV_KEYS = ['PATH', 'HOME', 'USERPROFILE', 'XDG_CONFIG_HOME'];

function isConfigLike(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return false;
  if (CONFIG_KEYS.some((key) => Object.prototype.hasOwnProperty.call(input, key))) return true;
  if (ENV_KEYS.some((key) => Object.prototype.hasOwnProperty.call(input, key))) return false;
  return !Object.keys(input).some((key) => isHarnessEnvKey(key));
}

/**
 * Pin a Tier 1 fixture to an explicit harness adapter.
 *
 * Config form: `pinHarness(config, adapter)` returns a new config whose
 * `harness.adapter` is the canonical adapter (input is not mutated; other
 * `harness.*` keys are preserved). Unknown adapter names throw instead of
 * silently falling back to host detection.
 *
 * Env form: `pinHarness(env, adapter, options)` returns a cleaned env (see
 * `pinHarnessEnv`).
 */
function pinHarness(configOrEnv, adapter, options = {}) {
  const canonical = requireCanonicalAdapter(adapter);
  if (!configOrEnv || typeof configOrEnv !== 'object' || Array.isArray(configOrEnv)) {
    throw new TypeError('pinHarness: expected a config or env object');
  }
  if (!isConfigLike(configOrEnv)) {
    return buildPinnedEnv(canonical, configOrEnv, options);
  }
  const harness = configOrEnv.harness && typeof configOrEnv.harness === 'object'
    && !Array.isArray(configOrEnv.harness)
    ? configOrEnv.harness
    : {};
  return { ...configOrEnv, harness: { ...harness, adapter: canonical } };
}

function buildPinnedEnv(canonical, baseEnv, options) {
  const base = baseEnv && typeof baseEnv === 'object' && !Array.isArray(baseEnv) ? baseEnv : {};
  const opts = options && typeof options === 'object' ? options : {};
  const out = {};
  for (const [key, value] of Object.entries(base)) {
    if (key === 'NODE_TEST_CONTEXT' || isHarnessEnvKey(key)) continue;
    out[key] = value;
  }
  // Installed-CLI markers live under HOME (~/.gemini/antigravity,
  // ~/.dsh/profiles, ~/.config/muse), so a neutral HOME is part of env
  // isolation. Without an explicit home, drop HOME/XDG entirely: in-process
  // detection then sees no filesystem markers. Spawned subprocesses must
  // pass { home } (an empty temp dir) because os.homedir() would otherwise
  // fall back to the passwd home.
  if (typeof opts.home === 'string' && opts.home) {
    out.HOME = opts.home;
    out.USERPROFILE = opts.home;
    out.XDG_CONFIG_HOME = path.join(opts.home, '.config');
  } else {
    delete out.HOME;
    delete out.USERPROFILE;
    delete out.XDG_CONFIG_HOME;
  }
  Object.assign(out, PINNED_ENV_MARKERS[canonical] || {});
  // Explicit fixture markers apply last: a test that wants host detection
  // (e.g. an "auto" config under a named env marker) asks for it by name.
  if (opts.markers && typeof opts.markers === 'object') Object.assign(out, opts.markers);
  return out;
}

/**
 * Return an env for Tier 1 spawns/detection: competing harness markers and
 * `NODE_TEST_CONTEXT` stripped, HOME pointed at an empty dir when
 * `options.home` is given, and the canonical session marker for `adapter`
 * set. Aliases resolve (`agy` -> antigravity); unknown adapters throw.
 */
function pinHarnessEnv(adapter, baseEnv = process.env, options = {}) {
  return buildPinnedEnv(requireCanonicalAdapter(adapter), baseEnv, options);
}

/** Clean env with no harness markers at all (generic detection). */
function cleanHarnessEnv(baseEnv = process.env, options = {}) {
  return buildPinnedEnv('generic', baseEnv, options);
}

function isExecutableFile(candidate) {
  try {
    fs.accessSync(candidate, fs.constants.X_OK);
    return fs.statSync(candidate).isFile();
  } catch (_) {
    return false;
  }
}

function defaultLiveCandidates(canonical) {
  if (canonical !== 'opencode') return [];
  const repoRoot = path.resolve(__dirname, '..', '..');
  return [
    path.join(repoRoot, 'node_modules', '.bin', 'opencode'),
    path.join(repoRoot, 'node_modules', '@opencode', 'cli', 'bin', 'opencode.exe')
  ];
}

/**
 * Whether a live external harness CLI (`opencode`, `agy`, `dsh`, ...) is
 * resolvable for `adapter`. `options.env` supplies PATH (default
 * `process.env`); `options.candidates`, when provided (even empty), replaces
 * the default extra candidates (repo-local opencode binaries).
 */
function hasLiveHarnessCli(adapter, options = {}) {
  const canonical = resolveCanonicalAdapter(adapter);
  if (!canonical) return false;
  const binary = LIVE_CLI_BY_ADAPTER[canonical];
  if (!binary) return false;
  const opts = options && typeof options === 'object' ? options : {};
  const env = opts.env && typeof opts.env === 'object' ? opts.env : process.env;
  const extras = opts.candidates !== undefined ? opts.candidates : defaultLiveCandidates(canonical);
  const candidates = [];
  if (Array.isArray(extras)) candidates.push(...extras);
  candidates.push(binary);
  for (const candidate of candidates) {
    if (typeof candidate !== 'string' || !candidate) continue;
    if (candidate.includes('/') || candidate.includes(path.sep)) {
      if (isExecutableFile(candidate)) return true;
      continue;
    }
    const dirs = typeof env.PATH === 'string' ? env.PATH.split(path.delimiter) : [];
    for (const dir of dirs) {
      if (dir && isExecutableFile(path.join(dir, candidate))) return true;
    }
  }
  return false;
}

/** Alias matching the name used in the spec Scope line. */
function isHarnessCliAvailable(adapter, options = {}) {
  return hasLiveHarnessCli(adapter, options);
}

/** True when `SDW_HARNESS_LIVE` opts in to `adapter` (or `all`/`1`/`true`). */
function isLiveHarnessEnabled(adapter, env = process.env) {
  const raw = env && typeof env === 'object' ? env.SDW_HARNESS_LIVE : undefined;
  if (typeof raw !== 'string' || !raw.trim()) return false;
  const canonical = resolveCanonicalAdapter(adapter);
  const requested = typeof adapter === 'string' ? adapter.trim().toLowerCase() : '';
  return raw.trim().toLowerCase().split(/[,\s]+/).filter(Boolean)
    .some((token) => token === canonical || token === requested
      || token === 'all' || token === '1' || token === 'true');
}

/** Tier 2 runs only when opted in (`SDW_HARNESS_LIVE`) AND the CLI exists. */
function shouldRunLiveHarness(adapter, options = {}) {
  const opts = options && typeof options === 'object' ? options : {};
  const env = opts.env && typeof opts.env === 'object' ? opts.env : process.env;
  return isLiveHarnessEnabled(adapter, env) && hasLiveHarnessCli(adapter, { ...opts, env });
}

/**
 * Tier 2 gate: call at the top of a live-CLI test. Returns true when the
 * test may run; otherwise calls `t.skip(...)` with the reason and returns
 * false (the caller then returns immediately).
 */
function skipUnlessLiveHarness(t, adapter, options = {}) {
  const opts = options && typeof options === 'object' ? options : {};
  const env = opts.env && typeof opts.env === 'object' ? opts.env : process.env;
  if (shouldRunLiveHarness(adapter, { ...opts, env })) return true;
  const canonical = resolveCanonicalAdapter(adapter) || String(adapter);
  const binary = LIVE_CLI_BY_ADAPTER[canonical];
  const reason = !isLiveHarnessEnabled(adapter, env)
    ? `live harness "${canonical}" not enabled: set SDW_HARNESS_LIVE=${canonical} to run Tier 2 live CLI tests`
    : `live harness CLI for "${canonical}"${binary ? ` (${binary})` : ''} is not available`;
  if (t && typeof t.skip === 'function') t.skip(reason);
  return false;
}

module.exports = {
  CANONICAL_ADAPTERS,
  ADAPTER_ALIASES,
  HARNESS_ENV_PREFIXES,
  resolveCanonicalAdapter,
  pinHarness,
  pinHarnessEnv,
  cleanHarnessEnv,
  hasLiveHarnessCli,
  isHarnessCliAvailable,
  isLiveHarnessEnabled,
  shouldRunLiveHarness,
  skipUnlessLiveHarness
};
