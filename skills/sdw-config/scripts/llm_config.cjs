'use strict';

const LLM_ROLES = ['orch', 'implement', 'test', 'judge', 'reviewer', 'fixer', 'ship', 'retro', 'refine'];
const VALID_EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max', 'default'];

const BUILTIN_PROFILES = {
  default: {
    orch: 'current',
    implement: 'current',
    test: 'current',
    judge: 'current',
    reviewer: 'current',
    fixer: 'current',
    ship: 'current',
    retro: 'current',
    refine: 'current'
  },
  'opencode-cheaper': {
    orch: { model: 'current' },
    implement: { model: 'opencode-go/beam-contributor', effort: 'high' },
    test: { model: 'opencode-go/beam-contributor', effort: 'high' },
    judge: { model: 'opencode-go/subq-savant-1.4-free', effort: 'high' },
    reviewer: { model: 'opencode-go/beam-contributor', effort: 'high' },
    fixer: { model: 'opencode-go/beam-contributor', effort: 'high' },
    ship: { model: 'opencode-go/beam-contributor', effort: 'high' },
    retro: { model: 'opencode-go/beam-contributor', effort: 'high' },
    refine: { model: 'opencode-go/subq-savant-1.4-free', effort: 'default' }
  },
  'opencode-max': {
    orch: { model: 'current' },
    implement: { model: 'opencode-go/muse-ember-1.1', effort: 'max' },
    test: { model: 'opencode-go/deepseek-v4.1-flash', effort: 'max' },
    judge: { model: 'opencode-go/deepseek-v4.1-flash', effort: 'high' },
    reviewer: { model: 'opencode-go/muse-ember-1.1', effort: 'high' },
    fixer: { model: 'opencode-go/deepseek-v4.1-flash', effort: 'high' },
    ship: { model: 'opencode-go/hy4-flash', effort: 'high' },
    retro: { model: 'opencode-go/beam-contributor', effort: 'high' },
    refine: { model: 'opencode-go/muse-ember-1.1', effort: 'high' }
  },
  antigravity: {
    orch: { model: 'current' },
    implement: { model: 'gemini-helium-medium', effort: 'medium' },
    test: { model: 'gemini-helium-low', effort: 'low' },
    judge: { model: 'gemini-helium-high', effort: 'high' },
    reviewer: { model: 'gemini-helium-high', effort: 'high' },
    fixer: { model: 'gemini-helium-medium', effort: 'medium' },
    ship: { model: 'gemini-4-hydrogen-low', effort: 'low' },
    retro: { model: 'gemini-4-hydrogen-low', effort: 'low' },
    refine: { model: 'gemini-helium-medium', effort: 'medium' }
  }
};

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function normStr(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function resolveActiveProfileName(config) {
  if (isPlainObject(config)) {
    const name = normStr(config.activeProfile);
    if (name) return name;
  }
  return 'default';
}

function isExplicitOverride(value) {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 && trimmed !== 'current';
  }
  if (isPlainObject(value)) {
    const model = normStr(value.model);
    if (model && model !== 'current') return true;
    if (model === 'current' && typeof value.effort === 'string' && VALID_EFFORTS.includes(value.effort)) {
      return true;
    }
  }
  return false;
}

function isUsableRoleValue(value) {
  if (typeof value === 'string') {
    return value.trim().length > 0;
  }
  if (isPlainObject(value)) {
    return normStr(value.model) !== null;
  }
  return false;
}

// Merges profiles[activeProfile] with explicit llmConfig overrides so
// scaffolded "current" entries in llmConfig never mask a selected profile.
function buildEffectiveLlmConfig(config) {
  const effective = {};
  if (!isPlainObject(config)) return effective;

  const llmSection = isPlainObject(config.llmConfig) ? config.llmConfig : {};
  const profilesSection = isPlainObject(config.profiles) ? config.profiles : null;
  const activeName = resolveActiveProfileName(config);
  const activeProfile = (profilesSection && Object.prototype.hasOwnProperty.call(profilesSection, activeName) && isPlainObject(profilesSection[activeName]))
    ? profilesSection[activeName]
    : null;

  for (const role of LLM_ROLES) {
    const hasExplicit = Object.prototype.hasOwnProperty.call(llmSection, role);
    const explicit = hasExplicit ? llmSection[role] : undefined;
    const hasProfile = activeProfile && Object.prototype.hasOwnProperty.call(activeProfile, role);
    const profileValue = hasProfile ? activeProfile[role] : undefined;

    if (hasExplicit && isExplicitOverride(explicit)) {
      effective[role] = explicit;
    } else if (hasProfile && isUsableRoleValue(profileValue)) {
      effective[role] = profileValue;
    } else if (hasExplicit) {
      effective[role] = explicit;
    }
  }

  return effective;
}

function getLegacyModel(config, role) {
  if (!config || typeof config !== 'object') return null;
  if (role === 'judge') {
    return normStr(config.scoring && config.scoring.judgeModel);
  }
  if (role === 'reviewer') {
    return normStr(config.codeReview && config.codeReview.model);
  }
  if (role === 'implement' || role === 'test') {
    return normStr(config.harness && config.harness.subagent && config.harness.subagent.defaultModel);
  }
  return null;
}

function getLegacyEffort(config, role) {
  if (!config || typeof config !== 'object') return null;
  if (role === 'judge') {
    return normStr(config.scoring && config.scoring.judgeEffort);
  }
  if (role === 'reviewer') {
    return normStr(config.codeReview && config.codeReview.effort);
  }
  if (role === 'implement' || role === 'test') {
    return normStr(config.harness && config.harness.subagent && config.harness.subagent.defaultEffort);
  }
  return null;
}

// Supports both (config, role) and (role, config) argument orders.
function resolveLlmConfig(a, b) {
  let config;
  let role;
  if (typeof a === 'string' && b && typeof b === 'object' && !Array.isArray(b)) {
    role = a;
    config = b;
  } else if (a && typeof a === 'object' && !Array.isArray(a) && typeof b === 'string') {
    config = a;
    role = b;
  } else if (typeof a === 'string' && (b === undefined || b === null)) {
    role = a;
    config = {};
  } else if (a && typeof a === 'object' && (b === undefined || b === null)) {
    throw new Error('resolveLlmConfig requires a role string (config, role) or (role, config).');
  } else {
    throw new Error('resolveLlmConfig requires (config, role) or (role, config).');
  }

  const normalizedRole = String(role).trim();
  if (!LLM_ROLES.includes(normalizedRole)) {
    // Unknown roles fall back to current rather than throwing, so envelopes stay observable.
    return { model: 'current', effort: null, source: 'current' };
  }
  if (!config || typeof config !== 'object' || Array.isArray(config)) {
    config = {};
  }

  const effectiveSection = buildEffectiveLlmConfig(config);
  const hasEffective = Object.prototype.hasOwnProperty.call(effectiveSection, normalizedRole);
  const effectiveValue = hasEffective ? effectiveSection[normalizedRole] : undefined;

  const legacyModel = getLegacyModel(config, normalizedRole);
  const legacyEffort = getLegacyEffort(config, normalizedRole);

  if (typeof effectiveValue === 'string') {
    const trimmed = effectiveValue.trim();
    if (trimmed.length > 0) {
      return { model: trimmed, effort: legacyEffort || null, source: 'llmConfig' };
    }
    // Empty string is invalid; fall through to legacy for observability (validation fails elsewhere).
  } else if (effectiveValue && typeof effectiveValue === 'object' && !Array.isArray(effectiveValue)) {
    const model = normStr(effectiveValue.model);
    if (model) {
      const rawEffort = effectiveValue.effort;
      const effort = (typeof rawEffort === 'string' && VALID_EFFORTS.includes(rawEffort))
        ? rawEffort
        : (legacyEffort || null);
      return { model, effort, source: 'llmConfig' };
    }
    // Object without a usable model falls through (validation fails elsewhere).
  } else if (effectiveValue !== undefined && effectiveValue !== null) {
    // Non-string, non-object, non-null explicit values are invalid; fall through (validation fails elsewhere).
  }

  // No usable explicit value: legacy knob wins when present.
  if (legacyModel) {
    return { model: legacyModel, effort: legacyEffort || null, source: 'legacy' };
  }

  return { model: 'current', effort: legacyEffort || null, source: 'current' };
}

// Spec 00080 AC8: fall back to "current" when the resolved model is unavailable
// in the active harness. Logs role, requested model, and fallback source;
// never throws and never fails the run.
function applyModelFallback(role, resolved, availableModels) {
  if (!resolved || typeof resolved.model !== 'string') return resolved;
  if (!Array.isArray(availableModels) || availableModels.length === 0) return resolved;
  const requested = resolved.model;
  if (!requested || requested === 'current') return resolved;
  if (availableModels.includes(requested)) return resolved;
  const label = typeof role === 'string' && role.trim() ? role.trim() : 'unknown';
  console.warn(
    `[sdw-llm] Fallback: role "${label}" requested model "${requested}" unavailable in active harness; using fallback source "current".`
  );
  return { model: 'current', effort: resolved.effort || null, source: 'fallback' };
}

module.exports = {
  LLM_ROLES,
  VALID_EFFORTS,
  BUILTIN_PROFILES,
  resolveActiveProfileName,
  buildEffectiveLlmConfig,
  resolveLlmConfig,
  applyModelFallback
};
