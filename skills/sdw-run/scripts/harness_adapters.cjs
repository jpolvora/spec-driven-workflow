'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const sandbox = require('./sandbox.cjs');

const VALID_EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max', 'default'];
const AGY_VALID_EFFORTS = ['none', 'low', 'medium', 'high', 'xhigh', 'max'];
const AGY_EFFORT_SUFFIX_RE = /-(?:none|low|medium|high|xhigh|max)$/;
const AGY_ROLE_MODES = {
  judge: 'plan',
  reviewer: 'plan',
  implement: 'accept-edits',
  test: 'accept-edits',
  fixer: 'accept-edits'
};
const DSH_ROLE_MODES = {
  judge: 'read-only',
  reviewer: 'read-only',
  implement: 'workspace-write',
  test: 'workspace-write',
  fixer: 'workspace-write'
};
const CLAUDE_ROLE_MODES = {
  judge: 'plan',
  reviewer: 'plan',
  retro: 'plan',
  implement: 'acceptEdits',
  test: 'acceptEdits',
  fixer: 'acceptEdits',
  ship: 'acceptEdits',
  refine: 'acceptEdits'
};
const CLAUDE_HOST_ALIASES = ['opus', 'sonnet', 'haiku', 'fable'];
const AGY_SESSION_ENV_VARS = new Set([
  'ANTIGRAVITY_CONVERSATION_ID',
  'ANTIGRAVITY_ROOT_CONVERSATION_ID',
  'ANTIGRAVITY_TRAJECTORY_ID',
  'ANTIGRAVITY_AGENT'
]);
// Spec 00515 AC3: direct launch/session markers the running host sets for
// its own session. Mirrors SESSION_MARKERS_BY_ADAPTER in
// skills/sdw-config/scripts/llm_config.cjs, the sole host-detection producer
// consumed here; ambient config/key/token markers and filesystem install
// markers are never session evidence.
const SESSION_EVIDENCE_MARKERS = new Set([
  ...AGY_SESSION_ENV_VARS,
  'ANTIGRAVITY_APP',
  'CLAUDECODE',
  'CLAUDE_CODE_ENTRYPOINT',
  'CLAUDE_CODE',
  'CLAUDE_PROJECT_DIR',
  'OPENCODE_RUN',
  'CURSOR_PROJECT_DIR',
  'CURSOR_SDK_TOKEN',
  'CURSOR_SDK_AGENT_ID',
  'GROK_SESSION',
  'DSH_USER_AGENT_SUFFIX'
]);
const EFFORT_RANK = ['low', 'medium', 'high', 'xhigh', 'max'];
const DSH_RANKED_EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'];

function escapeDoubleQuotedShell(value) {
  return String(value)
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\$/g, '\\$')
    .replace(/`/g, '\\`');
}

function parseDshModelRef(model) {
  if (typeof model !== 'string') return { provider: null, model: null, suffixEffort: null };
  const trimmed = model.trim();
  if (!trimmed || trimmed === 'current') return { provider: null, model: null, suffixEffort: null };
  const hashIdx = trimmed.indexOf('#');
  const stripped = hashIdx >= 0 ? trimmed.slice(0, hashIdx) : trimmed;
  const suffixRaw = hashIdx >= 0 ? trimmed.slice(hashIdx + 1).trim().toLowerCase() : '';
  const suffixEffort = DSH_RANKED_EFFORTS.includes(suffixRaw) ? suffixRaw : null;
  if (!stripped || stripped === 'current') return { provider: null, model: null, suffixEffort: null };
  const slash = stripped.indexOf('/');
  if (slash > 0) {
    // A provider is a single token: whitespace/control before the first slash
    // means that slash sits inside hostile text, so the model segment is
    // taken after the last slash instead (NS4).
    const effectiveSlash = /\s/.test(stripped.slice(0, slash))
      ? stripped.lastIndexOf('/')
      : slash;
    return {
      provider: stripped.slice(0, effectiveSlash) || null,
      model: stripped.slice(effectiveSlash + 1) || null,
      suffixEffort
    };
  }
  if (slash === 0) {
    return { provider: null, model: stripped.slice(1) || null, suffixEffort };
  }
  return { provider: null, model: stripped || null, suffixEffort };
}

function dshYamlScalar(value) {
  return JSON.stringify(String(value));
}

function buildDshPatchYaml(input, maybeEffort) {
  let model = null;
  let effort = maybeEffort;
  if (typeof input === 'string') {
    model = input;
    if (effort && typeof effort === 'object') effort = effort.effort;
  } else if (input && typeof input === 'object') {
    model = input.model;
    if (effort === undefined) effort = input.effort;
  }
  const parsed = parseDshModelRef(model);
  if (!parsed.model) return '';
  const lines = [
    '- id: agent-default-model',
    '  name: "@deepseek-ai/dsh-agent-default-model"',
    '  config:'
  ];
  if (parsed.provider) lines.push(`    provider: ${dshYamlScalar(parsed.provider)}`);
  lines.push(`    model: ${dshYamlScalar(parsed.model)}`);
  let normalizedEffort = typeof effort === 'string' ? effort.trim().toLowerCase() : null;
  if (!normalizedEffort || normalizedEffort === 'default') {
    normalizedEffort = parsed.suffixEffort || null;
  }
  if (normalizedEffort && DSH_RANKED_EFFORTS.includes(normalizedEffort)) {
    lines.push(`    reasoningEffort: ${dshYamlScalar(normalizedEffort)}`);
  }
  if (parsed.provider) {
    const isNativeDeepSeek = parsed.provider === 'deepseek-official' || parsed.provider === 'deepseek-account';
    if (!isNativeDeepSeek) {
      lines.push(
        '- id: llm-pi-ai',
        '  name: "@deepseek-ai/dsh-llm-pi-ai"',
        '  config:',
        '    providers:',
        `      ${dshYamlScalar(parsed.provider)}: {}`
      );
    }
    if (parsed.provider === 'deepseek-account') {
      lines.push(
        '- id: authorization',
        '  disabled: false',
        '- id: deepseek-account',
        '  disabled: false'
      );
    }
    lines.push('- id: credentials', '  disabled: false');
  }
  return `${lines.join('\n')}\n`;
}

// One declarative adapter registry (spec 00133): canonical ids in precedence
// order (most specific first; generic is the fallback), registered aliases,
// and env prefixes per adapter. VALID_ADAPTERS, alias resolution, and
// detection all read this table.
const ADAPTER_REGISTRY = [
  { id: 'antigravity', aliases: ['agy'], envPrefixes: ['ANTIGRAVITY_', 'AGY_'] },
  { id: 'dsh', aliases: ['deepseek-harness'], envPrefixes: [] },
  { id: 'claude-code', aliases: ['claude'], envPrefixes: ['CLAUDE_'] },
  { id: 'cursor-sdk', aliases: ['cursor-sdk-engine'], envPrefixes: ['CURSOR_SDK_'] },
  { id: 'cursor', aliases: ['cursor-cli', 'grok'], envPrefixes: ['CURSOR_', 'GROK_'] },
  { id: 'opencode', aliases: ['opencode2'], envPrefixes: ['OPENCODE_'] },
  { id: 'muse', aliases: ['meta-muse'], envPrefixes: ['MUSE_'] },
  { id: 'generic', aliases: ['unknown'], envPrefixes: [] }
];
const CANONICAL_ADAPTERS = ADAPTER_REGISTRY.map((entry) => entry.id);
const ADAPTER_ALIASES = {};
for (const entry of ADAPTER_REGISTRY) {
  for (const alias of entry.aliases) ADAPTER_ALIASES[alias] = entry.id;
}
const VALID_ADAPTERS = [
  'auto',
  ...CANONICAL_ADAPTERS,
  ...ADAPTER_REGISTRY.flatMap((entry) => entry.aliases)
];

function resolveCanonicalAdapter(name) {
  if (typeof name !== 'string') return null;
  if (name === 'auto') return 'auto';
  if (CANONICAL_ADAPTERS.includes(name)) return name;
  return ADAPTER_ALIASES[name] || null;
}

// Single sandbox-root flag shared by every follow-up command emitter
// (sdw_run, score_evaluator, review_evaluator). Emits --root only when
// root is a sandbox clone (CR-002: one copy, no drift).
function followUpRootFlag(root) {
  try {
    return root && sandbox.readMarker(root)
      ? ` --root "${escapeDoubleQuotedShell(sandbox.normalizePath(path.resolve(root)))}"`
      : '';
  } catch (_) {
    return '';
  }
}

function fsExists(targetPath) {
  try {
    return fs.existsSync(targetPath);
  } catch (_) {
    return false;
  }
}

// A session identifier (OPENCODE_SESSION_ID, AGY_SESSION_ID, ...) is direct
// evidence of the harness running this session. Ambient env markers and
// filesystem markers only show that a harness is installed.
function isSessionEvidence(marker) {
  return /^[A-Z][A-Z0-9_]*SESSION_ID$/.test(marker) || SESSION_EVIDENCE_MARKERS.has(marker);
}

// Collects every adapter whose markers match, ordered by evidence strength:
// session identifiers first, then the remaining markers in registry
// (precedence) order. Detection is a pure function of the passed env/homedir.
function collectHarnessMatches(env, options = {}) {
  if (!env || typeof env !== 'object') {
    return [];
  }
  const homedir = options.homedir || (env === process.env ? os.homedir() : (env.HOME || env.USERPROFILE));
  const sessionMatches = [];
  const otherMatches = [];
  for (const entry of ADAPTER_REGISTRY) {
    if (entry.id === 'generic') continue;
    const markers = [];
    if (entry.id === 'dsh') {
      if (typeof env.DSH_USER_AGENT_SUFFIX === 'string' && env.DSH_USER_AGENT_SUFFIX.startsWith('dsh-profile/')) {
        markers.push('DSH_USER_AGENT_SUFFIX');
      }
      if (typeof env.DSH_HOME === 'string' && env.DSH_HOME) {
        markers.push('DSH_HOME');
      }
    } else if (entry.envPrefixes.length > 0) {
      for (const key of Object.keys(env)) {
        if (!env[key]) continue;
        // CURSOR_SDK_* belongs to cursor-sdk, not the broader CURSOR_* prefix.
        if (entry.id === 'cursor' && key.startsWith('CURSOR_SDK_')) continue;
        if (entry.envPrefixes.some((prefix) => key.startsWith(prefix))) {
          markers.push(key);
        }
      }
      if (entry.id === 'claude-code' && env.CLAUDECODE) {
        markers.push('CLAUDECODE');
      }
    }
    if (homedir) {
      if (entry.id === 'antigravity' && fsExists(path.join(homedir, '.gemini', 'antigravity'))) {
        markers.push('~/.gemini/antigravity');
      }
      if (entry.id === 'dsh' && fsExists(path.join(homedir, '.dsh', 'profiles'))) {
        markers.push('~/.dsh/profiles');
      }
      if (entry.id === 'muse' && fsExists(path.join(homedir, '.config', 'muse'))) {
        markers.push('~/.config/muse');
      }
    }
    if (entry.id === 'dsh' && typeof env.DSH_HOME === 'string' && env.DSH_HOME
      && fsExists(path.join(env.DSH_HOME, 'profiles'))) {
      markers.push('$DSH_HOME/profiles');
    }
    if (entry.id === 'muse' && typeof env.XDG_CONFIG_HOME === 'string' && env.XDG_CONFIG_HOME
      && fsExists(path.join(env.XDG_CONFIG_HOME, 'muse'))) {
      markers.push('$XDG_CONFIG_HOME/muse');
    }
    if (markers.length > 0) {
      const match = { adapter: entry.id, markers };
      (markers.some(isSessionEvidence) ? sessionMatches : otherMatches).push(match);
    }
  }
  return sessionMatches.concat(otherMatches);
}

// Every marker detection inspects, derived from the registry prefixes plus
// the special env/fs markers collectHarnessMatches checks per adapter.
function inspectedHarnessMarkers() {
  const markers = [];
  for (const entry of ADAPTER_REGISTRY) {
    if (entry.id === 'generic') continue;
    for (const prefix of entry.envPrefixes) markers.push(`${prefix}*`);
    if (entry.id === 'antigravity') markers.push('~/.gemini/antigravity');
    if (entry.id === 'dsh') {
      markers.push('DSH_USER_AGENT_SUFFIX', 'DSH_HOME', '~/.dsh/profiles', '$DSH_HOME/profiles');
    }
    if (entry.id === 'claude-code') markers.push('CLAUDECODE', 'CLAUDE_CODE_ENTRYPOINT');
    if (entry.id === 'muse') markers.push('~/.config/muse', '$XDG_CONFIG_HOME/muse');
  }
  return markers;
}

/**
 * Diagnoses harness detection (spec 00133 AC3/AC4/AC5): the resolved adapter,
 * every matching adapter with its matched markers in precedence order, every
 * marker detection inspected, the winner's first matched marker (null when
 * generic), and, when options.taskContext is given, the dispatch envelope
 * formatDispatch emits for that adapter and task context. Reads the same
 * registry/matches as detectHarness, so the winner can never diverge from
 * detection.
 *
 * @param {object} [env=process.env]
 * @param {object} [options={}]
 * @param {object} [options.taskContext] - Task context to emit dispatch for (AC5)
 * @returns {{adapter: string, matches: Array<{adapter: string, markers: string[]}>, inspectedMarkers: string[], marker: string|null, dispatch?: object}}
 */
function diagnoseHarness(env = process.env, options = {}) {
  const matches = collectHarnessMatches(env, options);
  // Spec 00515 AC3: only direct session evidence selects a host; ambient
  // and filesystem install matches stay listed for diagnostics but never win.
  const sessionMatches = matches.filter((match) => match.markers.some(isSessionEvidence));
  const adapter = sessionMatches.length > 0 ? sessionMatches[0].adapter : 'generic';
  const diagnostics = {
    adapter,
    matches,
    inspectedMarkers: inspectedHarnessMarkers(),
    marker: sessionMatches.length > 0 ? sessionMatches[0].markers.find(isSessionEvidence) || null : null
  };
  if (options.taskContext) {
    const { taskContext, ...dispatchOptions } = options;
    diagnostics.dispatch = formatDispatch(adapter, taskContext, { ...dispatchOptions, env });
  }
  return diagnostics;
}

/**
 * Detects the active runtime agent harness by inspecting environment variables and process markers (AC2).
 *
 * @param {object} [env=process.env]
 * @param {object} [options={}]
 * @returns {string} One of the canonical adapter ids in ADAPTER_REGISTRY
 */
function detectHarness(env = process.env, options = {}) {
  // Spec 00515 AC3: llm_config.cjs is the shared host-detection producer;
  // this adapter consumes its session-evidence detector so both agree.
  try {
    const llmMod = require('../../sdw-config/scripts/llm_config.cjs');
    if (llmMod && typeof llmMod.detectSessionHarness === 'function') {
      return llmMod.detectSessionHarness(env);
    }
  } catch (_) {
    // fall through to the registry-based diagnosis below
  }
  return diagnoseHarness(env, options).adapter;
}

// Spec 00080 AC3: map dispatch task roles to llmConfig roles.
function taskRoleToLlmRole(role) {
  if (!role || typeof role !== 'string') return null;
  const normalized = role.trim().toLowerCase();
  if (normalized === 'implementation' || normalized === 'implement' || normalized === 'implementation worker' || normalized === 'implementation_worker') return 'implement';
  if (normalized === 'test_author' || normalized === 'test' || normalized === 'test author') return 'test';
  if (normalized === 'conformance_judge' || normalized === 'judge' || normalized === 'conformance judge') return 'judge';
  if (normalized === 'code_reviewer' || normalized === 'reviewer' || normalized === 'code reviewer') return 'reviewer';
  if (normalized === 'review_fixer' || normalized === 'fixer' || normalized === 'fix' || normalized === 'review fixer') return 'fixer';
  const known = ['implement', 'test', 'judge', 'reviewer', 'fixer', 'ship', 'retro', 'refine'];
  if (known.includes(normalized)) return normalized;
  return null;
}

function effortVariantList(model, config) {
  const variantsMap = config && config.harness && config.harness.effortVariants;
  if (!variantsMap || typeof variantsMap !== 'object' || Array.isArray(variantsMap)) return [];
  const modelKey = typeof model === 'string' ? model.trim() : '';
  if (!modelKey || !Object.prototype.hasOwnProperty.call(variantsMap, modelKey)) return [];
  const rawList = variantsMap[modelKey];
  if (!Array.isArray(rawList) || rawList.length === 0) return [];
  const list = [];
  for (const raw of rawList) {
    if (typeof raw !== 'string') continue;
    const value = raw.trim().toLowerCase();
    if (!VALID_EFFORTS.includes(value) || list.includes(value)) continue;
    list.push(value);
  }
  return list;
}

/**
 * Resolves the effective dispatch effort for a model against
 * harness.effortVariants. Requested efforts absent from the model's supported
 * list clamp to the highest supported effort ranked below them
 * (low < medium < high < xhigh < max), or the lowest supported effort when
 * none is below. `default` is the provider-default sentinel and is never
 * clamped; unknown models, absent maps, and empty lists leave the effort
 * unchanged. Never throws.
 */
function resolveEffectiveEffort(requestedEffort, model, config) {
  const rawRequested = requestedEffort === null || requestedEffort === undefined
    ? null
    : String(requestedEffort).trim();
  const requested = rawRequested || null;
  const unchanged = () => ({
    requestedEffort: requested,
    effectiveEffort: requested,
    deviated: false
  });
  if (!requested) return unchanged();
  const requestedLower = requested.toLowerCase();
  if (requestedLower === 'default' || !EFFORT_RANK.includes(requestedLower)) return unchanged();
  const variants = effortVariantList(model, config);
  if (variants.length === 0) return unchanged();
  if (variants.includes(requestedLower)) return unchanged();
  const requestedRank = EFFORT_RANK.indexOf(requestedLower);
  const ranked = variants.filter((value) => EFFORT_RANK.includes(value));
  const below = ranked.filter((value) => EFFORT_RANK.indexOf(value) < requestedRank);
  let effective;
  if (below.length > 0) {
    effective = below.reduce((best, value) => (
      EFFORT_RANK.indexOf(value) > EFFORT_RANK.indexOf(best) ? value : best
    ));
  } else if (ranked.length > 0) {
    effective = ranked.reduce((lowest, value) => (
      EFFORT_RANK.indexOf(value) < EFFORT_RANK.indexOf(lowest) ? value : lowest
    ));
  } else {
    effective = variants[0];
  }
  return {
    requestedEffort: requested,
    effectiveEffort: effective,
    deviated: effective.toLowerCase() !== requestedLower
  };
}

/**
 * Encodes a resolved effective effort into the spawn model reference as
 * `provider/model#variant` (spec 00398). Only real ranked efforts suffix;
 * absent, `default`, invalid, and `current` models keep the plain reference
 * so the host default applies and no effort is invented. An existing
 * `#variant` suffix is replaced by the effective effort. Never throws.
 */
function encodeModelReference(model, effort) {
  if (typeof model !== 'string') return model === undefined ? null : model;
  const trimmed = model.trim();
  if (!trimmed) return trimmed;
  const base = trimmed.split('#')[0];
  if (!base || base === 'current') return base || trimmed;
  const eff = typeof effort === 'string' ? effort.trim().toLowerCase() : '';
  if (!EFFORT_RANK.includes(eff)) return base;
  return `${base}#${eff}`;
}

function resolveDispatchModel(taskContext = {}, options = {}) {
  const subagentDefaults = (options.config && options.config.harness && options.config.harness.subagent) || {};
  const llmRole = taskRoleToLlmRole(taskContext.role);
  let resolvedModel = null;
  let resolvedEffort = null;
  if (llmRole) {
    try {
      const llmMod = require('../../sdw-config/scripts/llm_config.cjs');
      if (llmMod && typeof llmMod.resolveLlmConfig === 'function') {
        const res = llmMod.resolveLlmConfig(options.config || {}, llmRole);
        if (res) {
          resolvedModel = res.model;
          resolvedEffort = res.effort;
          // Spec 00080 AC8: unavailable configured model falls back to "current".
          const available = options.availableModels
            || (options.config && options.config.availableModels);
          if (llmMod && typeof llmMod.applyModelFallback === 'function' && Array.isArray(available) && available.length > 0) {
            const fb = llmMod.applyModelFallback(llmRole, { model: resolvedModel, effort: resolvedEffort, source: res.source }, available);
            if (fb) {
              resolvedModel = fb.model;
              resolvedEffort = fb.effort;
            }
          }
        }
      }
    } catch (_) {
      // fall through to defaults
    }
  }
  // Precedence: explicit taskContext value > resolved llmConfig/legacy/current > harness defaults > built-in.
  // Legacy knobs remain supported overrides below an explicit llmConfig value.
  const model = taskContext.model || resolvedModel || subagentDefaults.defaultModel || 'flash';
  const requestedEffort = taskContext.requestedEffort
    || taskContext.effort
    || options.requestedEffort
    || options.effort
    || resolvedEffort
    || subagentDefaults.defaultEffort
    || 'low';
  const resolved = resolveEffectiveEffort(requestedEffort, model, options.config || {});
  return {
    model,
    modelRef: encodeModelReference(model, resolved.effectiveEffort),
    effort: resolved.effectiveEffort,
    requestedEffort: resolved.requestedEffort,
    effectiveEffort: resolved.effectiveEffort,
    llmRole
  };
}

// Maps a canonical Claude model ID to the host Agent alias; 'current' (and
// empty) stays host-inherited (null). Unmapped IDs fail closed before any
// host dispatch, naming the role, the rejected model, and allowed aliases.
function mapClaudeHostModel(model, role) {
  const roleLabel = role || 'implement';
  if (typeof model !== 'string' || !model.trim() || model.trim() === 'current') return null;
  const trimmed = model.trim();
  const lower = trimmed.toLowerCase();
  if (CLAUDE_HOST_ALIASES.includes(lower)) return lower;
  for (const alias of CLAUDE_HOST_ALIASES) {
    if (lower === `claude-${alias}` || lower.startsWith(`claude-${alias}-`)) return alias;
  }
  throw new Error(
    `Claude host-subagent dispatch fail-closed for role "${roleLabel}": model "${trimmed}" is not mappable to a Claude Agent alias. `
    + `Allowed aliases: ${CLAUDE_HOST_ALIASES.join(', ')}.`
  );
}

// Claude effort is forwarded only when explicitly provided (context/options)
// or configured via llmConfig/harness defaults; the resolveDispatchModel
// built-in 'low' fallback is not explicit configuration and emits no flag.
function configuredClaudeEffort(options, llmRole) {
  const config = options && options.config;
  if (!config || !llmRole) return null;
  let configured = null;
  try {
    const llmMod = require('../../sdw-config/scripts/llm_config.cjs');
    if (llmMod && typeof llmMod.resolveLlmConfig === 'function') {
      const res = llmMod.resolveLlmConfig(config, llmRole);
      if (res && typeof res.effort === 'string') configured = res.effort.trim().toLowerCase();
    }
  } catch (_) {
    // fall through to harness defaults
  }
  if (!configured && config.harness && config.harness.subagent
    && typeof config.harness.subagent.defaultEffort === 'string') {
    configured = config.harness.subagent.defaultEffort.trim().toLowerCase();
  }
  return configured && EFFORT_RANK.includes(configured) ? configured : null;
}

function claudeEffortFlag(contextLike, options, llmRole, effectiveEffort) {
  const ctx = contextLike && typeof contextLike === 'object' ? contextLike : {};
  const opts = options && typeof options === 'object' ? options : {};
  const raw = [ctx.effort, ctx.requestedEffort, opts.effort].find((value) => value !== undefined);
  const effective = typeof effectiveEffort === 'string' ? effectiveEffort.trim().toLowerCase() : '';
  if (raw !== undefined) {
    if (typeof raw !== 'string') return null;
    const lower = raw.trim().toLowerCase();
    if (!EFFORT_RANK.includes(lower)) return null;
    return EFFORT_RANK.includes(effective) ? effective : lower;
  }
  const configured = configuredClaudeEffort(opts, llmRole);
  if (!configured) return null;
  return EFFORT_RANK.includes(effective) ? effective : configured;
}

/**
 * Formats a task dispatch envelope or command tailored to the targeted harness adapter (AC3, AC4, AC5).
 *
 * @param {string} adapterName - Configured or detected adapter name
 * @param {object} taskContext - Task metadata (taskId, title, role, promptFile, promptContent, model, effort)
 * @param {object} [options={}] - Additional execution options
 * @returns {object} Dispatch envelope
 */
function formatDispatch(adapterName, taskContext = {}, options = {}) {
  let target = adapterName;
  if (!target || target === 'auto') {
    target = detectHarness(options.env || process.env, options);
  }

  const canonical = resolveCanonicalAdapter(target);
  if (!canonical || canonical === 'auto') {
    console.warn(`[sdw-harness] Warning: Unrecognized harness adapter "${target}". Falling back to generic.`);
    target = 'generic';
  } else {
    target = canonical;
  }

  const promptFile = taskContext.promptFile || '';
  const promptText = promptFile
    ? `Read ${promptFile} and execute it exactly as written, then report back per its report contract.`
    : (taskContext.promptContent || '');
  const { model, modelRef, effort, requestedEffort, effectiveEffort, llmRole } = resolveDispatchModel(taskContext, options);
  // Escape order matters: backslash first, then the characters that stay
  // shell-active inside double quotes (" $ `), so the quoted argument is inert.
  const escapedPromptText = escapeDoubleQuotedShell(promptText);
  // "current" is an inherit marker, not a harness model id: omit it so the
  // harness keeps its own model.
  const modelFlagValue = model && model !== 'current' ? model : null;
  const effortFlagValue = VALID_EFFORTS.includes(effort) ? effort : null;

  switch (target) {
    case 'antigravity': {
      const modelHasEffortSuffix = Boolean(modelFlagValue && AGY_EFFORT_SUFFIX_RE.test(modelFlagValue));
      const agyEffortFlagValue = !modelHasEffortSuffix && AGY_VALID_EFFORTS.includes(effort) ? effort : null;
      const agyModeFlagValue = llmRole && AGY_ROLE_MODES[llmRole] ? AGY_ROLE_MODES[llmRole] : null;
      const hasTimeout = typeof options.timeoutMs === 'number' && Number.isFinite(options.timeoutMs) && options.timeoutMs > 0;
      const printTimeoutFlag = hasTimeout ? ` --print-timeout ${Math.ceil(options.timeoutMs / 1000)}s` : '';
      const command = `agy -p "${escapedPromptText}"`
        + ' --disable-slash-commands'
        + (agyModeFlagValue ? ` --mode ${agyModeFlagValue}` : '')
        + (modelFlagValue ? ` --model ${modelFlagValue}` : '')
        + (agyEffortFlagValue ? ` --effort ${agyEffortFlagValue}` : '')
        + printTimeoutFlag;
      return {
        harness: 'antigravity',
        mode: 'cli',
        command,
        model,
        modelRef,
        effort,
        requestedEffort,
        effectiveEffort
      };
    }

    case 'opencode': {
      const opencodeModel = modelFlagValue && effortFlagValue && effortFlagValue !== 'default' && !modelFlagValue.includes('#')
        ? `${modelFlagValue}#${effortFlagValue}`
        : modelFlagValue;
      const command = 'opencode run'
        + (opencodeModel ? ` -m ${opencodeModel}` : '')
        + ` "${escapedPromptText}"`;
      return {
        harness: 'opencode',
        mode: 'cli',
        command,
        model,
        modelRef,
        effort,
        requestedEffort,
        effectiveEffort
      };
    }

    case 'dsh': {
      const patchPath = (options && (options.patchPath || options.patchFile))
        || taskContext.patchPath || taskContext.patchFile || null;
      const patchFlag = patchPath
        ? ` --patch "${escapeDoubleQuotedShell(patchPath)}"`
        : '';
      const dshModeFlagValue = llmRole && DSH_ROLE_MODES[llmRole] ? DSH_ROLE_MODES[llmRole] : null;
      const command = `dsh headless${patchFlag}`
        + (dshModeFlagValue ? ` --permission-mode ${dshModeFlagValue}` : '')
        + ` --approval-policy never "${escapedPromptText}"`;
      return {
        harness: 'dsh',
        mode: 'cli',
        command,
        model,
        modelRef,
        effort,
        requestedEffort,
        effectiveEffort
      };
    }

    case 'claude-code': {
      const claudeModeFlagValue = llmRole && CLAUDE_ROLE_MODES[llmRole] ? CLAUDE_ROLE_MODES[llmRole] : null;
      const claudeEffortFlagValue = claudeEffortFlag(taskContext, options, llmRole, effectiveEffort);
      const command = `claude -p "${escapedPromptText}"`
        + (modelFlagValue ? ` --model ${modelFlagValue}` : '')
        + (claudeEffortFlagValue ? ` --effort ${claudeEffortFlagValue}` : '')
        + (claudeModeFlagValue ? ` --permission-mode ${claudeModeFlagValue}` : '')
        + ' --permission-prompts none';
      return {
        harness: 'claude-code',
        mode: 'cli',
        command,
        model,
        modelRef,
        effort,
        requestedEffort,
        effectiveEffort
      };
    }

    case 'cursor': {
      const command = 'agent -p --trust --force'
        + (modelFlagValue ? ` --model ${modelFlagValue}` : '')
        + ` "${escapedPromptText}"`;
      return {
        harness: 'cursor',
        mode: 'cli',
        command,
        model,
        modelRef,
        effort,
        requestedEffort,
        effectiveEffort
      };
    }

    case 'muse': {
      const command = 'muse exec'
        + (modelFlagValue ? ` --model ${modelFlagValue}` : '')
        + (effortFlagValue ? ` --reasoning-effort ${effortFlagValue}` : '')
        + ` "${escapedPromptText}"`;
      return {
        harness: 'muse',
        mode: 'cli',
        command,
        model,
        modelRef,
        effort,
        requestedEffort,
        effectiveEffort
      };
    }

    case 'cursor-sdk': {
      const instruction = promptFile
        ? `Read ${promptFile} and execute it exactly as written, then report back per its report contract.`
        : (promptText || `Execute task: ${taskContext.taskId || 'unspecified'}`);
      return {
        harness: 'cursor-sdk',
        mode: 'instruction',
        instruction,
        promptFile,
        model,
        modelRef,
        effort,
        requestedEffort,
        effectiveEffort
      };
    }

    case 'generic':
    default: {
      const instruction = promptFile
        ? `Read ${promptFile} and execute it exactly as written, then report back per its report contract.`
        : (promptText || `Execute task: ${taskContext.taskId || 'unspecified'}`);
      return {
        harness: 'generic',
        mode: 'instruction',
        instruction,
        promptFile,
        model,
        modelRef,
        effort,
        requestedEffort,
        effectiveEffort
      };
    }
  }
}

/**
 * Formats a host-native subagent dispatch block (spec 00515 AC11): concrete
 * opencode and antigravity instruction blocks naming the resolved model and
 * effort, with a generic contract fallback for other matched hosts. The
 * block names the host's own subagent mechanism only; it never carries a
 * CLI runner command.
 *
 * @param {string} adapterName - Host harness adapter name or alias
 * @param {object} [taskContext={}] - role, model, effort, promptFile/promptContent
 * @param {object} [options={}] - model/effort overrides and dispatch options
 * @returns {object} Host-native dispatch envelope with instruction text
 */
function formatHostNativeDispatch(adapterName, taskContext = {}, options = {}) {
  const context = taskContext && typeof taskContext === 'object' ? taskContext : {};
  let target = adapterName;
  if (!target || target === 'auto') {
    target = detectHarness(options.env || process.env, options);
  }
  const canonical = resolveCanonicalAdapter(target);
  const harness = canonical || (typeof target === 'string' && target.trim() ? target.trim() : 'generic');
  const role = context.role || options.role || null;
  let model = context.model || options.model || null;
  let effort = context.effort || context.requestedEffort || options.effort || null;
  if (!model || !effort) {
    const resolved = resolveDispatchModel(context, options);
    model = model || resolved.model || 'current';
    effort = effort || resolved.effort || 'default';
  }
  const promptFile = context.promptFile || options.promptFile || '';
  const promptText = promptFile
    ? `Read ${promptFile} and execute it exactly as written, then report back per its report contract.`
    : (context.promptContent || context.instruction || options.promptContent || '');
  let instruction;
  if (harness === 'opencode') {
    instruction = `Spawn one subagent through the opencode task tool for role ${role || 'implement'}:`
      + ` hand it the prompt "${promptText}" with model "${model}" and effort "${effort}" (opencode variant).`
      + ` The opencode host runs the child subagent natively; no CLI subprocess is started for this role.`
      + ` Give the subagent exactly that prompt and the resolved model/effort selection above.`;
  } else if (harness === 'antigravity') {
    instruction = `Delegate this task to a single Antigravity subagent via the Agent tool for role ${role || 'implement'}:`
      + ` give it the prompt "${promptText}", configure the subagent model as "${model}",`
      + ` and set its effort to "${effort}". Antigravity spawns the child in-process;`
      + ` do not start an external CLI process for this role.`;
  } else if (harness === 'claude-code') {
    const roleLabel = role || 'implement';
    const alias = mapClaudeHostModel(model, roleLabel);
    const hostEffort = claudeEffortFlag(context, options, taskRoleToLlmRole(roleLabel) || roleLabel, effort);
    const modelClause = alias
      ? ` with Agent model alias "${alias}"`
      : ' with no explicit model override (inherit the host model)';
    const effortClause = hostEffort
      ? ` and effort "${hostEffort}"`
      : ' and no explicit effort override';
    instruction = `Delegate this task to a single Claude Code subagent via the Agent tool for role ${roleLabel}:`
      + ` give it the prompt "${promptText}"${modelClause}${effortClause}.`
      + ` Claude Code spawns the child in-process; do not start an external CLI process for this role.`;
  } else if (harness === 'generic') {
    // The generic host has no concrete model catalog, so the fallback
    // names the model slot generically instead of a resolved model id.
    instruction = `Dispatch this task through the native subagent mechanism of host harness "generic".`
      + ` Use model "<MODEL>" with effort "${effort}" for role ${role || 'implement'} where the host supports subagent model/effort selection.`
      + ` No CLI runner command is used for this role. Hand the worker this prompt: ${promptText}`;
  } else {
    instruction = `Dispatch this task through the native subagent mechanism of host harness "${harness}".`
      + ` Use model "${model}" with effort "${effort}" for role ${role || 'implement'} where the host supports subagent model/effort selection.`
      + ` No CLI runner command is used for this role. Hand the worker this prompt: ${promptText}`;
  }
  return {
    harness,
    dispatchChannel: 'host-subagent',
    mode: 'host-subagent',
    instruction,
    block: instruction,
    text: instruction,
    promptFile,
    model,
    effort,
    requestedEffort: effort,
    effectiveEffort: effort
  };
}

/**
 * Returns user confirmation modality based on harness adapter (AC9).
 *
 * @param {string} adapterName
 * @param {object} [promptContext={}]
 * @param {object} [options={}]
 * @returns {object}
 */
function formatConfirmation(adapterName, promptContext = {}, options = {}) {
  let target = adapterName;
  if (!target || target === 'auto') {
    target = detectHarness(options.env || process.env, options);
  } else {
    const canonical = resolveCanonicalAdapter(target);
    if (!canonical || canonical === 'auto') {
      return {
        harness: 'generic',
        modality: 'default'
      };
    }
    target = canonical;
  }

  if (target === 'antigravity') {
    return {
      harness: 'antigravity',
      modality: 'ask_question',
      question: promptContext.question,
      options: promptContext.options
    };
  }

  return {
    harness: target,
    modality: 'readline',
    prompt: promptContext.question
  };
}

module.exports = {
  VALID_ADAPTERS,
  VALID_EFFORTS,
  ADAPTER_REGISTRY,
  CANONICAL_ADAPTERS,
  ADAPTER_ALIASES,
  resolveCanonicalAdapter,
  resolveEffectiveEffort,
  encodeModelReference,
  resolveDispatchModel,
  isSessionEvidence,
  detectHarness,
  diagnoseHarness,
  formatDispatch,
  parseDshModelRef,
  buildDshPatchYaml,
  formatHostNativeDispatch,
  mapClaudeHostModel,
  CLAUDE_ROLE_MODES,
  formatConfirmation,
  followUpRootFlag
};
