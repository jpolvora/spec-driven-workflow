'use strict';

const fs = require('fs');
const path = require('path');
const { execSync, spawnSync } = require('child_process');
const { parseAcceptanceCriteria } = require('./dag_planner.cjs');
const { followUpRootFlag } = require('./harness_adapters.cjs');
const { WORKER_ENVIRONMENT_BLOCK } = require('./worker_environment.cjs');

const CRITICITY_LEVELS = ['permissive', 'strict', 'perfectionist'];
const DEFAULT_CRITICITY = 'strict';
const VERDICT_VALUES = ['verified', 'failed'];
const DIFF_BYTE_LIMIT = 120000;
const JUDGE_TIMEOUT_MS = 600000;
const DEFAULT_ENV_ALLOWLIST = ['PATH', 'HOME', 'USERPROFILE', 'SYSTEMROOT', 'TEMP', 'TMP', 'LANG', 'LC_ALL'];

const CRITICITY_RUBRIC = {
  permissive: 'Credit partial satisfaction. A criterion passes when the diff contains any concrete attempt that plausibly addresses it.',
  strict: 'A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.',
  perfectionist: 'A criterion passes only when the diff implements it completely, with tests or explicit verification covering the stated behaviour.'
};

function normalizePath(p) {
  return p.replace(/\\/g, '/');
}

function getTouchedFiles(baseCommit, projectRoot) {
  const cwd = projectRoot || process.cwd();
  const fileSet = new Set();
  try {
    if (baseCommit) {
      const diffUncommitted = execSync(`git diff --name-only ${baseCommit}`, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
      diffUncommitted.split('\n').map(l => l.trim()).filter(Boolean).forEach(f => fileSet.add(normalizePath(f)));

      const diffCommitted = execSync(`git diff --name-only ${baseCommit} HEAD`, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
      diffCommitted.split('\n').map(l => l.trim()).filter(Boolean).forEach(f => fileSet.add(normalizePath(f)));
    }

    const statusOut = execSync('git status --porcelain', { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    statusOut.split('\n')
      .map(l => l.trim().replace(/^[A-Z?]{1,2}\s+/, '').trim())
      .filter(Boolean)
      .forEach(f => fileSet.add(normalizePath(f)));
  } catch (err) {
    // Git errors are ignored: a non-git workspace simply reports no touched files.
  }
  return Array.from(fileSet);
}

/**
 * Resolves the judge configuration (Spec 027 AC4, AC5, AC6).
 * Precedence for the judge command: explicit option or config value, then the
 * SDW_JUDGE_COMMAND environment variable (CI/unattended injection). When no
 * command is configured the judge defaults to the current agent model instance:
 * the host agent performs the judgment and submits the verdict.
 */
function resolveJudgeConfig(config) {
  const scoring = (config && typeof config.scoring === 'object' && config.scoring) ? config.scoring : {};
  const rawCriticity = String(scoring.judgeCriticity || '').trim().toLowerCase();
  const criticity = CRITICITY_LEVELS.includes(rawCriticity) ? rawCriticity : DEFAULT_CRITICITY;
  const command = normOpt(scoring.judgeCommand) || normOpt(process.env.SDW_JUDGE_COMMAND) || null;
  const rawJudgeMode = typeof scoring.judgeMode === 'string' ? scoring.judgeMode.trim().toLowerCase() : null;
  let judgeMode = 'subagent';
  if (rawJudgeMode === 'host') {
    judgeMode = 'host';
  } else if (rawJudgeMode === 'command' || command) {
    judgeMode = 'command';
  } else if (rawJudgeMode === 'subagent') {
    judgeMode = 'subagent';
  }

  const timeoutMs = Number(scoring.judgeTimeoutMs || scoring.timeoutMs) || JUDGE_TIMEOUT_MS;

  // Spec 00080 AC2/AC4: explicit llmConfig.judge > legacy scoring knobs > "current".
  // Legacy knobs remain supported overrides. Command/host modes record the key
  // without changing dispatch behaviour.
  let llmModel = null;
  let llmEffort = null;
  let llmSource = null;
  try {
    const llmMod = require('../../sdw-config/scripts/llm_config.cjs');
    if (llmMod && typeof llmMod.resolveLlmConfig === 'function') {
      const resolved = llmMod.resolveLlmConfig(config || {}, 'judge');
      if (resolved && typeof resolved === 'object') {
        llmModel = resolved.model;
        llmEffort = resolved.effort;
        llmSource = resolved.source;
      }
    }
  } catch (_) {
    // fall through to legacy
  }

  const baseModel = llmModel || normOpt(scoring.judgeModel);
  const baseEffort = llmEffort || normOpt(scoring.judgeEffort);
  const fb = applyJudgeFallback(baseModel, baseEffort, config);

  return {
    mode: command ? 'command' : 'agent',
    judgeMode,
    command,
    model: fb.model,
    provider: normOpt(scoring.judgeProvider),
    effort: fb.effort,
    apiEndpoint: normOpt(scoring.judgeApiEndpoint),
    criticity,
    timeoutMs,
    llmSource: llmSource || null
  };
}

function applyJudgeFallback(model, effort, config) {
  const requested = model || null;
  const available = config && Array.isArray(config.availableModels) ? config.availableModels : null;
  if (!requested || requested === 'current' || !available || available.length === 0) {
    return { model: requested, effort: effort || null };
  }
  if (available.includes(requested)) return { model: requested, effort: effort || null };
  try {
    const llmMod = require('../../sdw-config/scripts/llm_config.cjs');
    if (llmMod && typeof llmMod.applyModelFallback === 'function') {
      const fb = llmMod.applyModelFallback('judge', { model: requested, effort: effort || null, source: null }, available);
      return { model: fb.model, effort: fb.effort };
    }
  } catch (_) {
    // fall through
  }
  console.warn(
    `[sdw-llm] Fallback: role "judge" requested model "${requested}" unavailable in active harness; using fallback source "current".`
  );
  return { model: 'current', effort: effort || null };
}

function normOpt(value) {
  const str = typeof value === 'string' ? value.trim() : '';
  return str ? str : null;
}

function sandboxFenceFor(options = {}) {
  const cloneRaw = options.fenceRoot || options.cloneRoot || options.sandboxRoot || null;
  if (!cloneRaw) return null;
  try {
    const sandboxMod = require('./sandbox.cjs');
    return sandboxMod.sandboxFenceOptions({
      fenceRoot: cloneRaw,
      sourceRoot: options.sourceRoot || null
    });
  } catch (e) {
    return null;
  }
}

/**
 * Resolves judge artifact paths under the run directory.
 */
function resolveJudgePaths(options) {
  const root = path.resolve(options.targetRoot || process.cwd());
  const stateDir = options.stateDir ? path.resolve(root, options.stateDir) : path.join(root, '.sdw', 'state');
  const dir = path.join(stateDir, options.slug, options.runId);
  const rel = (p) => normalizePath(path.relative(root, p));
  const promptFile = path.join(dir, 'step-5-judge.prompt.md');
  const verdictFile = path.join(dir, 'step-5-judge.verdict.json');
  const diffFile = path.join(dir, 'step-5-judge.diff.txt');
  const criteriaFile = path.join(dir, 'step-5-judge.criteria.txt');
  return {
    dir,
    promptFileAbs: promptFile,
    promptFileRel: rel(promptFile),
    verdictFileAbs: verdictFile,
    verdictFileRel: rel(verdictFile),
    diffFileAbs: diffFile,
    diffFileRel: rel(diffFile),
    criteriaFileAbs: criteriaFile,
    criteriaFileRel: rel(criteriaFile)
  };
}

/**
 * Builds the dispatch envelope for a fresh-context judge subagent (Spec 00075 AC2-AC7, Spec 00080 AC3).
 * Carries the resolved llmConfig.judge model and effort.
 */
function buildJudgeEnvelope(options) {
  const { slug, runId, targetRoot, stateDir, acs, diff, judge, skillsRoot } = options;
  const paths = resolveJudgePaths({ slug, runId, targetRoot, stateDir });
  const resolvedSkillsRoot = skillsRoot || 'skills';
  let resolvedModel = (judge && judge.model) || null;
  let resolvedEffort = (judge && judge.effort) || null;
  try {
    const effectiveConfig = (options && options.config && typeof options.config === 'object')
      ? options.config
      : {};
    const merged = { ...effectiveConfig };
    if (options && options.llmConfig && typeof options.llmConfig === 'object') {
      merged.llmConfig = options.llmConfig;
    }
    if (merged.llmConfig || effectiveConfig.scoring || effectiveConfig.harness) {
      const llmMod = require('../../sdw-config/scripts/llm_config.cjs');
      if (llmMod && typeof llmMod.resolveLlmConfig === 'function') {
        const res = llmMod.resolveLlmConfig(merged, 'judge');
        if (res) {
          if (!resolvedModel && res.model) resolvedModel = res.model;
          else if (!resolvedModel) resolvedModel = res.model;
          else if (merged.llmConfig) resolvedModel = res.model;
          if (!resolvedEffort && res.effort) resolvedEffort = res.effort;
          else if (merged.llmConfig && res.effort) resolvedEffort = res.effort;
          // When an explicit llmConfig is present it wins over a stale judge param.
          if (merged.llmConfig) {
            resolvedModel = res.model;
            if (res.effort) resolvedEffort = res.effort;
          }
        }
      }
    }
  } catch (_) {
    // keep judge-provided values
  }
  // Spec 00080 AC8: unavailable configured model falls back to "current".
  try {
    const available = (options && Array.isArray(options.availableModels) && options.availableModels)
      || (options && options.config && Array.isArray(options.config.availableModels) && options.config.availableModels)
      || null;
    if (available && available.length > 0 && resolvedModel && resolvedModel !== 'current' && !available.includes(resolvedModel)) {
      const llmMod = require('../../sdw-config/scripts/llm_config.cjs');
      if (llmMod && typeof llmMod.applyModelFallback === 'function') {
        const fb = llmMod.applyModelFallback('judge', { model: resolvedModel, effort: resolvedEffort, source: null }, available);
        resolvedModel = fb.model;
        resolvedEffort = fb.effort;
      } else {
        console.warn(
          `[sdw-llm] Fallback: role "judge" requested model "${resolvedModel}" unavailable in active harness; using fallback source "current".`
        );
        resolvedModel = 'current';
      }
    }
  } catch (_) {
    // fallback must never fail the run
  }
  const envelope = {
    type: 'judge',
    role: 'conformance_judge',
    slug,
    runId,
    model: resolvedModel,
    effort: resolvedEffort,
    skillsRoot: resolvedSkillsRoot,
    promptFile: paths.promptFileRel,
    verdictFile: paths.verdictFileRel,
    submitCommand: `node "${resolvedSkillsRoot}/sdw-run/scripts/sdw_run.cjs" score submit --run-id ${runId} --verdict ${paths.verdictFileRel}${followUpRootFlag(targetRoot)}`
  };
  const fenceOpts = sandboxFenceFor(options);
  if (fenceOpts) {
    envelope.fenceRoot = fenceOpts.fenceRoot;
    envelope.sandboxRoot = fenceOpts.sandboxRoot;
    envelope.cwd = fenceOpts.fenceRoot;
    envelope.workingDir = fenceOpts.fenceRoot;
    envelope.sandboxFence = fenceOpts.fenceText;
  }
  return envelope;
}

/**
 * Collects the generated diff for the judge context (Spec 027 AC3).
 */
function collectDiff(targetRoot, baseCommit) {
  const cwd = targetRoot || process.cwd();
  let text = '';
  let files = [];
  try {
    text = execSync(baseCommit ? `git diff ${baseCommit}` : 'git diff HEAD', {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      maxBuffer: 64 * 1024 * 1024
    });
  } catch (e) {
    text = '';
  }
  try {
    const names = execSync(baseCommit ? `git diff --name-only ${baseCommit}` : 'git diff --name-only HEAD', {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore']
    });
    files = names.split('\n').map(l => normalizePath(l.trim())).filter(Boolean);
  } catch (e) {
    files = [];
  }

  const bytes = Buffer.byteLength(text, 'utf8');
  let truncated = false;
  if (bytes > DIFF_BYTE_LIMIT) {
    text = Buffer.from(text, 'utf8').subarray(0, DIFF_BYTE_LIMIT).toString('utf8') + '\n... [diff truncated at ' + DIFF_BYTE_LIMIT + ' bytes]\n';
    truncated = true;
  }

  return { text, bytes, truncated, files };
}

function criteriaBlock(acs) {
  return acs.map(ac => `- ${ac.id.trim()}: ${ac.text}`).join('\n');
}

/**
 * Builds the fenced judge prompt: acceptance criteria plus diff only
 * (Spec 027 AC3). Cumulative transcripts, evidence records, and blueprints are
 * deliberately excluded so the judge cannot inherit the implementer's claims.
 */
function buildJudgePrompt(options) {
  const { slug, acs, diff, criticity, judge } = options;
  const criticityLevel = CRITICITY_LEVELS.includes(criticity) ? criticity : DEFAULT_CRITICITY;
  const total = acs.length;

  const lines = [];
  lines.push(`# Conformance judge — ${slug}`);
  lines.push('');
  lines.push('You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.');
  lines.push('');
  const fenceOpts = sandboxFenceFor(options);
  if (fenceOpts) {
    lines.push(fenceOpts.fenceText);
  }
  lines.push(WORKER_ENVIRONMENT_BLOCK);
  lines.push('');
  lines.push(`## Criticity: ${criticityLevel}`);
  lines.push(CRITICITY_RUBRIC[criticityLevel]);
  lines.push('');
  lines.push(`## Acceptance criteria (${total})`);
  lines.push(criteriaBlock(acs));
  lines.push('');
  lines.push(`## Code diff (${diff.files.length} file(s), ${diff.bytes} byte(s)${diff.truncated ? ', TRUNCATED' : ''})`);
  if (diff.files && diff.files.length > 0) {
    lines.push('');
    lines.push('### Touched files');
    diff.files.forEach(f => lines.push(`- ${f}`));
  }
  lines.push('');
  lines.push('```diff');
  lines.push(diff.text || '(empty diff)');
  lines.push('```');
  lines.push('');
  const resolvedSkillsRoot = options.skillsRoot || 'skills';
  lines.push('## Qualitative evaluation instructions (sdw-rules harness)');
  lines.push(`Load and apply the \`sdw-rules\` skill (located at \`${resolvedSkillsRoot}/sdw-rules/SKILL.md\` or \`.agents/skills/sdw-rules/SKILL.md\`) and its anti-patterns reference (\`${resolvedSkillsRoot}/sdw-rules/references/anti_patterns.md\`).`);
  lines.push('Conduct an in-depth qualitative evaluation across the following dimensions:');
  lines.push('1. Strict Acceptance Criteria verification against actual diff and touched files (verify each criterion independently with concrete file and diff citations).');
  lines.push('2. Code quality, correctness, and implementation soundness.');
  lines.push('3. Best practices, idioms, and design consistency.');
  lines.push('4. Performance efficiency and unnecessary computational overhead.');
  lines.push('5. Redundancy, duplicated logic, and repeated function calls.');
  lines.push('6. Simplicity and anti-overengineering (enforce YAGNI; flag excessive abstractions or single-use patterns per sdw-rules).');
  lines.push('7. File organization and modular structure.');
  lines.push('');
  lines.push('## Output contract');
  lines.push('Reply with JSON only, no prose around it:');
  lines.push('```json');
  lines.push('{');
  lines.push('  "score": 0,');
  lines.push('  "verdicts": [');
  lines.push('    { "id": "AC1", "verdict": "verified", "evidence": "path/to/file:line" }');
  lines.push('  ],');
  lines.push('  "qualitativeFindings": {');
  lines.push('    "quality": "assessment of code quality and correctness",');
  lines.push('    "simplicity": "YAGNI compliance assessment",');
  lines.push('    "performance": "efficiency assessment"');
  lines.push('  },');
  lines.push('  "notes": "optional short justification"');
  lines.push('}');
  lines.push('```');
  lines.push('');
  lines.push('## Rules');
  lines.push('- `score` is an integer from 0 to 10 and must equal round(verified criteria / total criteria * 10).');
  lines.push('- Every criterion above appears exactly once in `verdicts`, with `verdict` set to `verified` or `failed`.');
  lines.push('- `evidence` cites a file path from the diff; when failing, state the missing behaviour instead.');
  lines.push('- Judge the criteria and the diff only. Never assume work that is not visible in the diff.');
  lines.push('- When the diff is truncated, judge only what is visible and say so in `notes`.');
  if (diff.truncated) {
    lines.push('');
    lines.push('## Split-judge completion for a truncated diff (diffTruncated)');
    lines.push('- When `diffTruncated` is true, this prompt may be one of several disjoint criterion subsets: if you were dispatched as a supplementary fresh-context judge, judge only the criteria and the subset diff supplied to you.');
    lines.push('- State in `notes` that this is a split-judge subset, and judge each criterion supplied to you exactly once from the diff supplied to you.');
    lines.push('- Do not merge subset verdicts yourself and do not judge any criterion outside your subset diff: merging is host work (the host merges disjoint subset verdicts mechanically before `score submit`), not judge work.');
    lines.push('- No criterion may be host-judged: judge only what is visible in the diff supplied to you, and say so in `notes` when the diff is truncated.');
  }
  lines.push('');

  const judgeMeta = [];
  if (judge && judge.model) judgeMeta.push(`model=${judge.model}`);
  if (judge && judge.provider) judgeMeta.push(`provider=${judge.provider}`);
  if (judge && judge.effort) judgeMeta.push(`effort=${judge.effort}`);
  if (judge && judge.apiEndpoint) judgeMeta.push(`endpoint=${judge.apiEndpoint}`);

  return {
    prompt: lines.join('\n'),
    criteriaText: criteriaBlock(acs) + '\n',
    criticity: criticityLevel,
    judgeMeta,
    totalAcs: total,
    diffBytes: diff.bytes,
    diffTruncated: diff.truncated,
    diffFiles: diff.files
  };
}

/**
 * Validates a judge verdict against the specification criteria (Spec 027 AC7, AC10).
 */
function validateVerdict(raw, options) {
  const acs = (options && options.acs) || [];
  const errors = [];
  const knownIds = new Set(acs.map(ac => ac.id.trim()));

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, errors: ['Verdict must be a JSON object of the shape {"score": <0-10>, "verdicts": [...]}.'], data: null };
  }

  const score = raw.score;
  if (!Number.isInteger(score) || score < 0 || score > 10) {
    errors.push(`Verdict "score" must be an integer between 0 and 10 (received: ${JSON.stringify(score)}).`);
  }

  const verdicts = raw.verdicts;
  if (!Array.isArray(verdicts) || verdicts.length === 0) {
    errors.push('Verdict "verdicts" must be a non-empty array.');
  } else {
    const seen = new Set();
    verdicts.forEach((entry, index) => {
      const label = `verdicts[${index}]`;
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
        errors.push(`${label} must be an object.`);
        return;
      }
      const id = typeof entry.id === 'string' ? entry.id.trim() : '';
      if (!id) {
        errors.push(`${label}.id must be a non-empty acceptance criterion id.`);
        return;
      }
      if (!knownIds.has(id)) {
        errors.push(`${label}.id "${id}" is not an acceptance criterion of this specification.`);
        return;
      }
      if (seen.has(id)) {
        errors.push(`${label}.id "${id}" appears more than once.`);
      }
      seen.add(id);
      const verdict = typeof entry.verdict === 'string' ? entry.verdict.trim().toLowerCase() : '';
      if (!VERDICT_VALUES.includes(verdict)) {
        errors.push(`${label}.verdict must be one of: ${VERDICT_VALUES.join(', ')} (received: ${JSON.stringify(entry.verdict)}).`);
      }
      const evidence = typeof entry.evidence === 'string' ? entry.evidence.trim() : '';
      if (!evidence) {
        errors.push(`${label}.evidence must be a non-empty string citing the diff or the missing behaviour.`);
      }
    });
    for (const ac of acs) {
      const id = ac.id.trim();
      if (!seen.has(id)) {
        errors.push(`Missing verdict for acceptance criterion ${id}.`);
      }
    }
  }

  if (raw.notes !== undefined && raw.notes !== null && typeof raw.notes !== 'string') {
    errors.push('Verdict "notes" must be a string when present.');
  }

  if (raw.qualitativeFindings !== undefined && raw.qualitativeFindings !== null) {
    if (typeof raw.qualitativeFindings !== 'object' || Array.isArray(raw.qualitativeFindings)) {
      errors.push('Verdict "qualitativeFindings" must be an object when present.');
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    data: errors.length === 0 ? {
      score,
      verdicts: raw.verdicts.map(entry => ({
        id: entry.id.trim(),
        verdict: String(entry.verdict).trim().toLowerCase(),
        evidence: entry.evidence.trim()
      })),
      qualitativeFindings: (raw.qualitativeFindings && typeof raw.qualitativeFindings === 'object' && !Array.isArray(raw.qualitativeFindings))
        ? raw.qualitativeFindings
        : null,
      notes: typeof raw.notes === 'string' ? raw.notes : null
    } : null
  };
}

/**
 * Mechanically merges disjoint split-judge subset verdicts into one verdict
 * for `score submit` (Spec 00119): each criterion judged exactly once by a
 * fresh judge, score derived from the merged verdicts, split recorded in
 * `notes`. Derived score through production code only; overlaps, missing or
 * unknown criteria, and malformed entries fail closed with `data: null`.
 * Legacy parts carrying only `verdicts` (no score, no notes) merge the same way.
 *
 * Carry-through semantics for every other Step 5 contract field, pinned
 * deterministically (CR-001): part `score` values are ignored and the score
 * is derived from the merged verdicts; non-empty `notes` are trimmed and
 * joined in part order after the split marker; per-criterion `evidence` is
 * trimmed and the merged verdicts are emitted in criterion order.
 * `qualitativeFindings` merge per dimension over the union of dimension
 * names (trimmed) from all parts, in part order: differing non-empty string
 * assessments for one dimension join with ` | `, exact duplicates collapse
 * to one, empty-string/null/missing dimensions contribute nothing, unknown
 * dimensions are preserved, and no non-empty findings anywhere yields
 * `qualitativeFindings: null`. A non-string dimension value or an empty
 * dimension name is malformed and fails closed. Unknown top-level part and
 * verdict-entry fields are dropped (the merged verdict is rebuilt from the
 * contract fields only).
 */
function mergeSplitVerdicts(parts, options) {
  const fail = (errors) => ({ valid: false, errors, data: null });
  const acs = options && options.acs;
  if (!Array.isArray(acs) || acs.length === 0) {
    return fail(['mergeSplitVerdicts requires options.acs: a non-empty array of acceptance criteria.']);
  }
  const acIds = [];
  const knownIds = new Set();
  for (const ac of acs) {
    const id = ac && typeof ac.id === 'string' ? ac.id.trim() : '';
    if (!id) {
      return fail(['mergeSplitVerdicts requires every criterion in options.acs to carry a non-empty string id.']);
    }
    if (knownIds.has(id)) {
      return fail([`mergeSplitVerdicts requires unique criteria in options.acs: "${id}" appears more than once (duplicate).`]);
    }
    knownIds.add(id);
    acIds.push(id);
  }
  if (!Array.isArray(parts) || parts.length === 0) {
    return fail(['mergeSplitVerdicts requires parts: a non-empty array of subset verdicts, each with a non-empty verdicts array.']);
  }

  const errors = [];
  const byId = new Map();
  const partNotes = [];
  const partFindings = [];
  parts.forEach((part, partIndex) => {
    const label = `parts[${partIndex}]`;
    if (!part || typeof part !== 'object' || Array.isArray(part)) {
      errors.push(`${label} must be an object with a verdicts array.`);
      return;
    }
    if (part.notes !== undefined && part.notes !== null && typeof part.notes !== 'string') {
      errors.push(`${label}.notes must be a string when present.`);
    }
    if (part.qualitativeFindings !== undefined && part.qualitativeFindings !== null
      && (typeof part.qualitativeFindings !== 'object' || Array.isArray(part.qualitativeFindings))) {
      errors.push(`${label}.qualitativeFindings must be an object when present.`);
    } else if (part.qualitativeFindings && typeof part.qualitativeFindings === 'object') {
      for (const [dimension, value] of Object.entries(part.qualitativeFindings)) {
        if (!dimension.trim()) {
          errors.push(`${label}.qualitativeFindings dimension names must be non-empty.`);
        } else if (value !== undefined && value !== null && typeof value !== 'string') {
          errors.push(`${label}.qualitativeFindings.${dimension.trim()} must be a string when present.`);
        }
      }
    }
    if (!Array.isArray(part.verdicts) || part.verdicts.length === 0) {
      errors.push(`${label}.verdicts must be a non-empty array of verdict entries.`);
      return;
    }
    if (typeof part.notes === 'string' && part.notes.trim()) partNotes.push(part.notes.trim());
    if (part.qualitativeFindings && typeof part.qualitativeFindings === 'object' && !Array.isArray(part.qualitativeFindings)) {
      partFindings.push(part.qualitativeFindings);
    }
    part.verdicts.forEach((entry, entryIndex) => {
      const entryLabel = `${label}.verdicts[${entryIndex}]`;
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
        errors.push(`${entryLabel} must be an object.`);
        return;
      }
      const id = typeof entry.id === 'string' ? entry.id.trim() : '';
      if (!id) {
        errors.push(`${entryLabel}.id must be a non-empty acceptance criterion id.`);
        return;
      }
      const named = `${entryLabel} (${id})`;
      if (!knownIds.has(id)) {
        errors.push(`${named}.id "${id}" is not an acceptance criterion of this specification.`);
      } else if (byId.has(id)) {
        errors.push(`${named} judges ${id} more than once (duplicate): each criterion must be judged exactly once across the split subsets.`);
      } else {
        byId.set(id, entry);
      }
      const verdict = typeof entry.verdict === 'string' ? entry.verdict.trim().toLowerCase() : '';
      if (!VERDICT_VALUES.includes(verdict)) {
        errors.push(`${named}.verdict must be one of: ${VERDICT_VALUES.join(', ')} (received: ${JSON.stringify(entry.verdict)}).`);
      }
      const evidence = typeof entry.evidence === 'string' ? entry.evidence.trim() : '';
      if (!evidence) {
        errors.push(`${named}.evidence must be a non-empty string citing the diff or the missing behaviour.`);
      }
    });
  });
  for (const id of acIds) {
    if (!byId.has(id)) {
      errors.push(`Missing verdict for acceptance criterion ${id}: ${id} is missing from every split subset.`);
    }
  }
  if (errors.length > 0) return fail(errors);

  const verdicts = acIds.map(id => {
    const entry = byId.get(id);
    return {
      id,
      verdict: String(entry.verdict).trim().toLowerCase(),
      evidence: entry.evidence.trim()
    };
  });
  const verifiedCount = verdicts.filter(v => v.verdict === 'verified').length;
  const score = Math.max(0, Math.min(10, Math.round((verifiedCount / acIds.length) * 10)));
  const notes = ['split-judge merge: disjoint subset verdicts merged mechanically, each criterion judged exactly once by a fresh judge',
    ...partNotes].join(' | ');
  const findingsByDimension = new Map();
  for (const findings of partFindings) {
    for (const [rawDimension, rawValue] of Object.entries(findings)) {
      const dimension = rawDimension.trim();
      const value = typeof rawValue === 'string' ? rawValue.trim() : '';
      if (!dimension || !value) continue;
      if (!findingsByDimension.has(dimension)) findingsByDimension.set(dimension, []);
      const values = findingsByDimension.get(dimension);
      if (!values.includes(value)) values.push(value);
    }
  }
  const qualitativeFindings = findingsByDimension.size === 0
    ? null
    : Object.fromEntries(Array.from(findingsByDimension.entries(), ([dimension, values]) => [dimension, values.join(' | ')]));
  return {
    valid: true,
    errors: [],
    data: { score, verdicts, qualitativeFindings, notes }
  };
}

/**
 * Applies a validated verdict to produce the Step 5 score report (Spec 027 AC7, AC9).
 * The score is derived from the per-criterion verdicts so it stays deterministic;
 * a divergent judge-reported score is recorded instead of trusted.
 */
function applyVerdict(verdict, options) {
  const acs = (options && options.acs) || [];
  const minScore = options && options.minScore !== undefined ? options.minScore : 9;
  const judgeMeta = (options && options.judge) || {};

  const byId = {};
  for (const entry of verdict.verdicts) {
    byId[entry.id] = entry;
  }

  const verifiedAcs = [];
  const failingAcs = [];
  for (const ac of acs) {
    const id = ac.id.trim();
    const entry = byId[id];
    if (entry && entry.verdict === 'verified') {
      verifiedAcs.push({ id, text: ac.text, evidence: entry.evidence });
    } else {
      failingAcs.push({
        id,
        text: ac.text,
        reason: entry && entry.verdict === 'failed' ? entry.evidence : 'No verdict produced for this criterion.'
      });
    }
  }

  const totalAcs = acs.length;
  const verifiedCount = verifiedAcs.length;
  const score = totalAcs === 0 ? 0 : Math.max(0, Math.min(10, Math.round((verifiedCount / totalAcs) * 10)));
  const passed = totalAcs > 0 && score >= minScore;

  let feedback;
  if (totalAcs === 0) {
    feedback = 'Specification has no acceptance criteria. Fails closed with score 0/10.';
  } else if (!passed) {
    feedback = `Conformance score is ${score}/10 (minimum required: ${minScore}/10).\n` +
      `The following acceptance criteria were judged unmet:\n` +
      failingAcs.map(f => `- ${f.id}: ${f.text}\n  Reason: ${f.reason}`).join('\n') +
      `\nAddress the reasons above and re-run the workflow.`;
  } else {
    feedback = `Conformance score is ${score}/10 (meets or exceeds required threshold ${minScore}/10). ${verifiedCount}/${totalAcs} acceptance criteria judged verified against the diff.`;
  }

  return {
    score,
    passed,
    minScore,
    totalAcs,
    verifiedCount,
    failingCount: failingAcs.length,
    verifiedAcs,
    failingAcs,
    touchedFiles: options && Array.isArray(options.touchedFiles) ? options.touchedFiles : [],
    evidenceLinks: {},
    judge: {
      mode: judgeMeta.mode || 'agent',
      criticity: judgeMeta.criticity || DEFAULT_CRITICITY,
      model: judgeMeta.model || null,
      provider: judgeMeta.provider || null,
      effort: judgeMeta.effort || null,
      apiEndpoint: judgeMeta.apiEndpoint || null,
      reportedScore: verdict.score,
      scoreMismatch: verdict.score !== score,
      notes: verdict.notes || null,
      diffBytes: judgeMeta.diffBytes !== undefined ? judgeMeta.diffBytes : null,
      diffTruncated: Boolean(judgeMeta.diffTruncated)
    },
    feedback
  };
}

/**
 * Executes a configured judge command (Spec 027 AC4).
 * Tokens: {promptFile}, {verdictFile}, {diffFile}, {criteriaFile}, {slug}, {targetRoot}.
 */
function runJudgeCommand(options) {
  const config = options.config || {};
  const judge = options.judge || resolveJudgeConfig(config);
  if (!judge.command) {
    return { success: false, exitCode: 1, error: 'No scoring.judgeCommand configured.' };
  }

  const quote = (value) => {
    const str = String(value);
    if (process.platform === 'win32') {
      if (/["\r\n]/.test(str)) throw new Error(`Unsafe path for judge command substitution: ${str}`);
      return `"${str}"`;
    }
    return `'${str.replace(/'/g, "'\\''")}'`;
  };

  const substituted = judge.command
    .replace(/\{promptFile\}/g, quote(options.promptFileAbs))
    .replace(/\{verdictFile\}/g, quote(options.verdictFileAbs))
    .replace(/\{diffFile\}/g, quote(options.diffFileAbs))
    .replace(/\{criteriaFile\}/g, quote(options.criteriaFileAbs))
    .replace(/\{slug\}/g, options.slug)
    .replace(/\{targetRoot\}/g, quote(options.targetRoot));

  const allowlist = (config.implementation && Array.isArray(config.implementation.envAllowlist) && config.implementation.envAllowlist.length > 0)
    ? config.implementation.envAllowlist
    : DEFAULT_ENV_ALLOWLIST;
  const filteredEnv = {};
  for (const key of allowlist) {
    const foundKey = Object.keys(process.env).find(k => k.toUpperCase() === String(key).toUpperCase());
    if (foundKey) filteredEnv[key] = process.env[foundKey];
  }
  filteredEnv.SDW_JUDGE_PROMPT = options.promptFileAbs;
  filteredEnv.SDW_JUDGE_VERDICT = options.verdictFileAbs;
  filteredEnv.SDW_JUDGE_DIFF = options.diffFileAbs;
  filteredEnv.SDW_JUDGE_CRITERIA = options.criteriaFileAbs;
  filteredEnv.SDW_SPEC_SLUG = options.slug;
  filteredEnv.SDW_TARGET_ROOT = options.targetRoot;
  // AC4: command mode records the model key without changing dispatch. The
  // "current" sentinel is not a concrete harness model id, so it must never
  // leak into the external command environment (before llmConfig, model was
  // null here and the variable stayed unset).
  if (judge.model && judge.model !== 'current') filteredEnv.SDW_JUDGE_MODEL = judge.model;
  if (judge.provider) filteredEnv.SDW_JUDGE_PROVIDER = judge.provider;
  if (judge.effort) filteredEnv.SDW_JUDGE_EFFORT = judge.effort;
  if (judge.apiEndpoint) filteredEnv.SDW_JUDGE_API_ENDPOINT = judge.apiEndpoint;

  const judgeTimeoutMs = judge.timeoutMs || JUDGE_TIMEOUT_MS;

  const proc = spawnSync(substituted, {
    cwd: options.targetRoot,
    shell: true,
    env: filteredEnv,
    timeout: judgeTimeoutMs,
    encoding: 'utf8'
  });

  if (proc.error && proc.error.code === 'ETIMEDOUT') {
    return { success: false, timedOut: true, exitCode: 1, error: `Judge command timed out after ${judgeTimeoutMs}ms.` };
  }
  if (proc.status !== 0) {
    const stderr = proc.stderr ? String(proc.stderr).trim() : '';
    return { success: false, exitCode: proc.status || 1, error: stderr || `Judge command exited with status ${proc.status}.` };
  }
  return { success: true, exitCode: 0, stdout: proc.stdout };
}

/**
 * Reads and parses a verdict file.
 */
function readVerdictFile(verdictFileAbs) {
  if (!fs.existsSync(verdictFileAbs)) {
    return { ok: false, error: `Verdict file not found: "${normalizePath(verdictFileAbs)}".` };
  }
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(verdictFileAbs, 'utf8'));
  } catch (err) {
    return { ok: false, error: `Verdict file "${normalizePath(verdictFileAbs)}" is not valid JSON: ${err.message}` };
  }
  return { ok: true, verdict: parsed };
}

const MERGE_CLI_USAGE = 'Usage: node skills/sdw-run/scripts/score_evaluator.cjs merge --spec <specFile> --parts <a.json>,<b.json> [--parts <c.json>] --out <verdictFile>';

/**
 * Deterministic host anchor for merging split-judge subset verdicts
 * (CR-003): reads the spec criteria and every subset verdict JSON file,
 * merges mechanically, and writes the merged verdict for `score submit`.
 * Exit codes: 0 merged and written, 1 merge rejected (errors on stderr,
 * no output written), 2 usage / unreadable input / malformed JSON.
 */
function mergeCliMain(argv) {
  const args = Array.isArray(argv) ? argv : [];
  if (args[0] !== 'merge') {
    console.error(MERGE_CLI_USAGE);
    return 2;
  }
  let specFile = null;
  let outFile = null;
  const partFiles = [];
  for (let i = 1; i < args.length; i++) {
    const arg = args[i];
    if (arg !== '--spec' && arg !== '--parts' && arg !== '--out') {
      console.error(`Unknown argument "${arg}". ${MERGE_CLI_USAGE}`);
      return 2;
    }
    const value = args[++i];
    if (!value || value.startsWith('--')) {
      console.error(`Missing value for ${arg}. ${MERGE_CLI_USAGE}`);
      return 2;
    }
    if (arg === '--spec') specFile = value;
    else if (arg === '--out') outFile = value;
    else partFiles.push(...value.split(',').map(s => s.trim()).filter(Boolean));
  }
  if (!specFile || !outFile || partFiles.length === 0) {
    console.error(MERGE_CLI_USAGE);
    return 2;
  }
  let acs;
  let parts;
  try {
    acs = parseAcceptanceCriteria(fs.readFileSync(specFile, 'utf8'));
    parts = partFiles.map(f => JSON.parse(fs.readFileSync(f, 'utf8')));
  } catch (err) {
    console.error(`merge: ${err.message}`);
    return 2;
  }
  const merged = mergeSplitVerdicts(parts, { acs });
  if (!merged.valid) {
    console.error(merged.errors.join('\n'));
    return 1;
  }
  try {
    fs.writeFileSync(outFile, JSON.stringify(merged.data, null, 2) + '\n');
  } catch (err) {
    console.error(`merge: ${err.message}`);
    return 2;
  }
  console.log(`Merged ${parts.length} subset verdict(s) into ${outFile} (score ${merged.data.score}/10).`);
  return 0;
}

module.exports = {
  CRITICITY_LEVELS,
  DEFAULT_CRITICITY,
  VERDICT_VALUES,
  DIFF_BYTE_LIMIT,
  CRITICITY_RUBRIC,
  getTouchedFiles,
  resolveJudgeConfig,
  resolveJudgePaths,
  buildJudgeEnvelope,
  collectDiff,
  buildJudgePrompt,
  validateVerdict,
  mergeSplitVerdicts,
  mergeCliMain,
  applyVerdict,
  runJudgeCommand,
  readVerdictFile,
  parseAcceptanceCriteria
};

if (require.main === module) {
  process.exitCode = mergeCliMain(process.argv.slice(2));
}
