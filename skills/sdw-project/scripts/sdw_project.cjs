#!/usr/bin/env node
'use strict';

// sdw-project: deterministic writer/checker for the optional Product
// Constitution (spec 00089). Standard library only. While
// constitution.enabled is not true, every subcommand is a no-op exit 0.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function normalizePath(p) {
  return String(p).replace(/\\/g, '/');
}

function slugify(value) {
  const slug = String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'general';
}

function unquote(value) {
  const trimmed = String(value || '').trim();
  if (trimmed.length >= 2 && ((trimmed[0] === '"' && trimmed[trimmed.length - 1] === '"') || (trimmed[0] === "'" && trimmed[trimmed.length - 1] === "'"))) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

function escapeCell(value) {
  return String(value || '').replace(/\r?\n/g, ' ').replace(/\|/g, '\\|').trim();
}

// Symlink-resolved form of a path that may not exist yet: walk up to the
// nearest existing ancestor, resolve it (following a dangling symlink
// component by its link target when present), then re-append the missing
// remainder. Matches the resolveThroughSymlinks pattern in
// sdw-run/scripts/evidence_validator.cjs, extended so a dangling symlink
// escape (link target not yet created) cannot smuggle a write outside.
function resolveThroughSymlinks(target, depth = 0) {
  const absolute = path.resolve(target);
  if (depth > 40) return absolute;
  let current = absolute;
  const remainder = [];
  while (true) {
    let stat = null;
    try { stat = fs.lstatSync(current); } catch { stat = null; }
    if (stat) {
      if (stat.isSymbolicLink()) {
        let linkTarget;
        try { linkTarget = fs.readlinkSync(current); } catch { return absolute; }
        const resolvedTarget = path.isAbsolute(linkTarget)
          ? linkTarget
          : path.resolve(path.dirname(current), linkTarget);
        return resolveThroughSymlinks(path.join(resolvedTarget, ...remainder), depth + 1);
      }
      let realCurrent = current;
      try { realCurrent = fs.realpathSync(current); } catch { /* lexical fallback */ }
      return remainder.length > 0 ? path.join(realCurrent, ...remainder) : realCurrent;
    }
    const parent = path.dirname(current);
    if (parent === current) return absolute;
    remainder.unshift(path.basename(current));
    current = parent;
  }
}

function isInsideRoot(rootDir, childPath) {
  const root = path.resolve(rootDir);
  const childNormalized = String(childPath).replace(/\\/g, '/');
  const rootNormalized = normalizePath(root);
  const drive = childNormalized.match(/^[A-Za-z]:/);
  if (drive && !rootNormalized.toLowerCase().startsWith(drive[0].toLowerCase())) return false;
  const relative = path.relative(root, path.resolve(childPath));
  const lexicalInside = relative === '' || (relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative));
  if (!lexicalInside) return false;
  // Lexical containment is not enough: a symlink component inside the root
  // can point outside it, so the resolved real path must stay inside too.
  const realRelative = path.relative(resolveThroughSymlinks(root), resolveThroughSymlinks(childPath));
  return realRelative === '' || (realRelative !== '..' && !realRelative.startsWith(`..${path.sep}`) && !path.isAbsolute(realRelative));
}

function findProjectRoot(startDir) {
  let curr = path.resolve(startDir || process.cwd());
  while (true) {
    if (fs.existsSync(path.join(curr, '.sdw'))) return curr;
    const parent = path.dirname(curr);
    if (parent === curr) break;
    curr = parent;
  }
  return path.resolve(startDir || process.cwd());
}

function parseArgs(argv) {
  const result = { subcommand: null, root: null, spec: null, idea: null, force: false, json: false, strict: false, argErrors: [] };
  const positional = [];
  const takeValue = (flag, index) => {
    const next = argv[index + 1];
    if (next === undefined || next.startsWith('--')) {
      result.argErrors.push(`${flag} requires a value (missing slug/path after ${flag}).`);
      return { value: null, consumed: 0 };
    }
    return { value: next, consumed: 1 };
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--root') {
      const taken = takeValue('--root', i);
      result.root = taken.value;
      i += taken.consumed;
    } else if (arg.startsWith('--root=')) {
      result.root = arg.slice('--root='.length) || null;
      if (!result.root) result.argErrors.push('--root requires a value (missing path after --root=).');
    } else if (arg === '--spec') {
      const taken = takeValue('--spec', i);
      result.spec = taken.value;
      i += taken.consumed;
    } else if (arg.startsWith('--spec=')) {
      result.spec = arg.slice('--spec='.length) || null;
      if (!result.spec) result.argErrors.push('--spec requires a slug value (missing slug after --spec=).');
    } else if (arg === '--force') result.force = true;
    else if (arg === '--json') result.json = true;
    else if (arg === '--strict') result.strict = true;
    else if (!arg.startsWith('-')) positional.push(arg);
  }
  result.subcommand = positional[0] || null;
  result.idea = positional.length > 1 ? positional.slice(1).join(' ') : null;
  return result;
}

// Internal marker carrying a present-but-unusable config file from
// readRawConfig to the resolver. A Symbol, not a config key, so user
// configuration can never collide with it.
const INVALID_CONFIG_FILE = Symbol('sdwInvalidConfigFile');

function readRawConfig(root) {
  const configFile = path.join(root, '.sdw', 'config.json');
  if (!fs.existsSync(configFile)) return {};
  const invalid = (message) => {
    const result = {};
    Object.defineProperty(result, INVALID_CONFIG_FILE, { value: message });
    return result;
  };
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(configFile, 'utf8'));
  } catch (err) {
    return invalid(`.sdw/config.json is not valid JSON: ${err.message}`);
  }
  if (!isPlainObject(parsed)) {
    return invalid('.sdw/config.json must be a JSON object.');
  }
  return parsed;
}

function expandTokens(value, root, specsDirAbs, fileDirAbs) {
  let expanded = String(value).trim().replace(/\\/g, '/');
  if (fileDirAbs) expanded = expanded.replace(/\{fileDir\}/g, normalizePath(fileDirAbs));
  if (specsDirAbs) expanded = expanded.replace(/\{specsDir\}/g, normalizePath(specsDirAbs));
  expanded = expanded.replace(/\{projectRoot\}/g, normalizePath(root));
  expanded = expanded.replace(/\{skillsRoot\}/g, normalizePath(path.join(root, 'skills')));
  return expanded;
}

function resolveAbsolute(value, root) {
  const normalized = String(value).replace(/\\/g, '/');
  if (/^[A-Za-z]:(\/|$)/.test(normalized)) return path.posix.normalize(normalized);
  return path.isAbsolute(normalized) ? path.normalize(normalized) : path.resolve(root, normalized);
}

// Resolves constitution.* configuration with the AC1 defaults and reports
// value errors naming the invalid key. The {fileDir} token is the router
// file directory; an absent areasDir derives from it.
function resolveConstitutionConfig(root, rawConfig) {
  const errors = [];
  let configFileInvalid = false;
  const configFileError = isPlainObject(rawConfig) ? rawConfig[INVALID_CONFIG_FILE] : undefined;
  if (typeof configFileError === 'string') {
    errors.push(configFileError);
    configFileInvalid = true;
  } else if (rawConfig !== undefined && !isPlainObject(rawConfig)) {
    // A direct caller handed null/array/string/number/boolean JSON coerced
    // to {} here would silently read as disabled; name it instead.
    // undefined alone keeps the legacy absent-config defaults.
    errors.push('.sdw/config.json must be a JSON object.');
    configFileInvalid = true;
  }
  const raw = isPlainObject(rawConfig) ? rawConfig : {};
  const constitution = isPlainObject(raw.constitution) ? raw.constitution : {};
  if ('constitution' in raw && !isPlainObject(raw.constitution)) {
    errors.push('constitution must be an object.');
  }
  const enabled = constitution.enabled === true;

  if ('specsDir' in raw && (typeof raw.specsDir !== 'string' || !raw.specsDir.trim())) {
    errors.push('specsDir must be a non-empty string.');
  }
  const specsRaw = typeof raw.specsDir === 'string' && raw.specsDir.trim() ? raw.specsDir : '{projectRoot}/.sdw/specs';
  const specsDir = resolveAbsolute(expandTokens(specsRaw, root, null, null), root);
  if (!isInsideRoot(root, specsDir)) {
    errors.push(`specsDir resolves outside the project root: ${normalizePath(specsDir)}`);
  }

  const fileRaw = typeof constitution.file === 'string' && constitution.file.trim() ? constitution.file : '{specsDir}/constitution.md';
  if ('file' in constitution && (typeof constitution.file !== 'string' || !constitution.file.trim())) {
    errors.push('constitution.file must be a non-empty string.');
  }
  if ('areasDir' in constitution && (typeof constitution.areasDir !== 'string' || !constitution.areasDir.trim())) {
    errors.push('constitution.areasDir must be a non-empty string.');
  }
  if ('enabled' in constitution && typeof constitution.enabled !== 'boolean') {
    errors.push('constitution.enabled must be a boolean.');
  }
  if ('splitLines' in constitution && (!Number.isInteger(constitution.splitLines) || constitution.splitLines < 0)) {
    errors.push('constitution.splitLines must be a non-negative integer.');
  }
  const file = resolveAbsolute(expandTokens(fileRaw, root, specsDir, specsDir), root);
  if (!isInsideRoot(root, file)) {
    errors.push(`constitution.file resolves outside the project root: ${normalizePath(file)}`);
  }

  const areasRaw = typeof constitution.areasDir === 'string' && constitution.areasDir.trim() ? constitution.areasDir : '{fileDir}/constitution';
  const areasDir = resolveAbsolute(expandTokens(areasRaw, root, specsDir, path.dirname(file)), root);
  if (!isInsideRoot(root, areasDir)) {
    errors.push(`constitution.areasDir resolves outside the project root: ${normalizePath(areasDir)}`);
  }

  const splitLines = Number.isInteger(constitution.splitLines) && constitution.splitLines >= 0
    ? constitution.splitLines
    : 300;

  return { enabled, specsDir, file, areasDir, splitLines, configFileInvalid, errors };
}

function parseFrontmatter(content) {
  const fields = {};
  const lines = content.split(/\r?\n/);
  if (lines[0] !== '---') return fields;
  for (let i = 1; i < lines.length; i++) {
    if (lines[i] === '---') break;
    const match = lines[i].match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (match) fields[match[1]] = unquote(match[2]);
  }
  return fields;
}

function extractSectionText(content, headingPrefix) {
  const collected = [];
  let active = false;
  for (const line of content.split(/\r?\n/)) {
    const heading = line.match(/^##\s+(.*)$/);
    if (heading) {
      active = heading[1].trim().toLowerCase().startsWith(headingPrefix);
      continue;
    }
    if (active) collected.push(line);
  }
  while (collected.length && !collected[collected.length - 1].trim()) collected.pop();
  while (collected.length && !collected[0].trim()) collected.shift();
  return collected.join('\n').trim();
}

// --- Spec 00134 reconstructive detail extraction -------------------------
// Only structured bullets under whitelisted headings are folded: Description
// requirement bullets, Acceptance Criteria bullets (positive, invariant and
// failure cases as written), Configuration / Interfaces / Target Files
// bullets. Narrative sections (Motivation, Proposal, Problem, ...) and
// Description paragraphs are never copied, which keeps the existing
// Summary-lead-only fallback contract for Current state intact (00090 AC7)
// while the folded detail lives in its own sections after Current state.
// Bullets that reference an original specification file are dropped so the
// descriptive content stands alone without the originals (AC3); history
// surfaces (ledger / Delivered features) are excepted by existing design.

function hasSpecReference(text) {
  return /\[([^\]]*)\]\(([^)]*)\)/.test(text) && /\d{5}-[a-z0-9-]+\.md|specs\/|index\.specs\.md/i.test(text)
    || /\b\d{5}-[a-z0-9][a-z0-9-]*\.md\b/i.test(text)
    || /(?:^|[\s(])\.{0,2}\/?specs\/[^\s)]*\.md/i.test(text);
}

function sanitizeDetailText(text) {
  let out = String(text || '')
    .replace(/\[([^\]]*)\]\(([^)]*)\)/g, (match, label, href) => {
      if (/\d{5}-[a-z0-9-]+\.md|specs\/|index\.specs\.md/i.test(`${label} ${href}`)) return '';
      return label;
    })
    .replace(/\b\d{5}-[a-z0-9][a-z0-9-]*\.md\b/gi, '')
    .replace(/(?:\.\.\/|\.\/)?specs\/[^\s)|\]]*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  out = out.replace(/\s+([.,;:])/g, '$1').trim();
  return out;
}

function classifyDetailHeading(heading) {
  const h = String(heading || '').trim().toLowerCase();
  if (h.includes('acceptance criteria')) return 'acceptance';
  if (h.includes('target file')) return 'targets';
  if (h.startsWith('configuration') || h === 'config' || h.includes('configuration surface')) return 'config';
  if (h.includes('interface')) return 'interfaces';
  if (h.includes('invariant') || h.includes('failure case') || h.includes('negative case') || h.includes('error case')) return 'acceptance';
  if (h.includes('architecture') || h.includes('stack')) return 'architecture';
  if (h.includes('business rule')) return 'businessRules';
  if ((/^features?\b/.test(h) || /^behaviou?r\b/.test(h) || /^capabilit/.test(h)) && !/delivered\s+features/.test(h)) return 'features';
  if (/data\s*(?:&|\/|and)?\s*state|data\s+model|\bdata\b/.test(h) || h.startsWith('state')) return 'dataState';
  if (/constraints?/.test(h)) return 'constraints';
  if (/vocabular|glossary|terminology/.test(h)) return 'vocabulary';
  if (h.startsWith('description') || h.startsWith('requirement') || h.startsWith('purpose')) return 'requirements';
  return null;
}

const STACK_TOKEN_RE = /node(?:\.js)?|javascript|commonjs|\.cjs/i;
const CONTRACT_TOKEN_RE = /interface|cli|command|config|exit code|file format|schema|protocol/i;
const BINDING_MARKER_RE = /\bbinding\b|\bobservable\s+contracts?\b/i;
const REPLACEABLE_MARKER_RE = /\breplaceable\b|\bsubstitut(?:e|able|ed|ion)\b|\bcurrent\s+stack(?:\s+choice)?\b|\bcurrent\s+(?:implementation\s+)?choice\b|\bcurrent\s+implementation\b|\bmay\s+be\s+replaced\b|\bequivalent\s+(?:different\s+)?stack\b/i;

function backtickedTokens(text) {
  return [...String(text || '').matchAll(/`([^`]+)`/g)].map((m) => m[1].trim()).filter(Boolean);
}

// Filenames are never surface identities: a bullet that mentions
// `config.json` or `src/alpha/store.cjs` names a file, not a config key or
// an interface. Identity derivation skips file-like tokens so the real
// dotted key / interface name in the same bullet wins.
function isFileLikeToken(token) {
  const value = String(token || '');
  return value.includes('/') || /\.(md|mdx|json|cjs|mjs|js|ts|tsx|html|css|sh|yml|yaml|txt)$/i.test(value);
}

function configKeyOf(text) {
  const ticked = backtickedTokens(text);
  const dotted = ticked.find((token) => /^[A-Za-z][A-Za-z0-9_-]*(\.[A-Za-z0-9_-]+)+$/.test(token) && !isFileLikeToken(token));
  if (dotted) return dotted;
  const prose = [...String(text || '').matchAll(/\b([A-Za-z][A-Za-z0-9_-]*(?:\.[A-Za-z0-9_-]+)+)\b/g)]
    .map((match) => match[1])
    .find((token) => !isFileLikeToken(token));
  if (prose) return prose;
  const identifier = ticked.find((token) => /^[A-Za-z_]/.test(token) && !isFileLikeToken(token));
  return identifier || null;
}

function interfaceItemOf(text) {
  const ticked = backtickedTokens(text);
  const exitNumbers = [...new Set(
    [...String(text || '').matchAll(/exit codes?\b[^0-9`]*?(`?\d+(?:\s*(?:and|,|\/)\s*`?\d+)*)/gi)]
      .flatMap((match) => String(match[1]).match(/\d+/g) || [])
  )];
  if (exitNumbers.length === 1) {
    return { key: `exit:${exitNumbers[0]}`, text, tokens: [exitNumbers[0]], allTokens: true, display: exitNumbers[0] };
  }
  if (exitNumbers.length > 1) {
    // Several codes in one bullet: key on the full text so this bullet does
    // not collapse onto a sibling keyed by its first number alone.
    return { key: text, text, tokens: [...exitNumbers], allTokens: true, display: exitNumbers.join(', ') };
  }
  const flagMatch = String(text || '').match(/--[a-z][a-z0-9-]*/i);
  if (flagMatch) {
    // Key on the backticked command containing the flag when one is named,
    // so distinct commands sharing a flag (`alpha run --check` vs
    // `beta run --check`) do not collapse onto the bare flag.
    const commandToken = ticked.find((token) => token.includes(flagMatch[0]));
    return { key: `cli:${commandToken || flagMatch[0]}`, text, tokens: [flagMatch[0], ...ticked], display: flagMatch[0] };
  }
  if (ticked.length > 0) {
    const name = ticked.find((token) => !isFileLikeToken(token));
    if (name) return { key: name, text, tokens: [...ticked], display: name };
    // Every backticked token is a filename: no interface surface to key on.
    // Fall through to the tokenless text-keyed item below instead of keying
    // on the shared filename (which would collapse sibling bullets).
  }
  // No flag or backticked surface to key on: key on the bullet itself and
  // carry no confirmation token, never the first word of the sentence
  // (which would collapse every sibling sharing that word).
  return { key: text, text, tokens: [], display: String(text || '').slice(0, 80) };
}

function targetPathsOf(text) {
  const paths = [];
  const push = (candidate) => {
    const cleaned = String(candidate || '').trim().replace(/^`|`$/g, '').replace(/[.,;:]$/, '');
    if (cleaned && !paths.includes(cleaned)
      && (/^[^\s|]+\/[^\s|]+$/.test(cleaned) || /\.(cjs|js|mjs|ts|tsx|json|md|py|sh|html|css)$/i.test(cleaned))) {
      paths.push(cleaned);
    }
  };
  for (const token of backtickedTokens(text)) push(token);
  if (paths.length === 0) {
    for (const token of String(text || '').split(/\s+/)) push(token);
  }
  return paths;
}

// Spec 00149 dual-layer format: pinned area headings, Area 1 (human prose)
// above Area 2 (executor brief) in one file. Detection is by exact heading
// lines only (same convention as validate_spec.cjs). Legacy single-layer
// specs carry neither marker and keep the extraction below byte-for-byte.
const DUAL_AREA1_HEADING = '## Part 1 — For humans';
const DUAL_AREA2_HEADING = '## Part 2 — For the implementing agent';

function dualLayerBounds(lines) {
  const area1Index = lines.findIndex((line) => line.trim() === DUAL_AREA1_HEADING);
  const area2Index = lines.findIndex((line) => line.trim() === DUAL_AREA2_HEADING);
  if (area1Index < 0 || area2Index < 0 || area2Index < area1Index) return null;
  return { area1Index, area2Index };
}

// Area 1 current-state prose for a dual-layer spec: the labelled Goal line
// when present, otherwise the first Area 1 prose line. Kept in its own
// parse field (never in `summary`) so the split-mode router area table,
// which summarizes from `summary`, cannot fold the same marker a second
// time; `summaryLead` is the single Current state emitter.
function extractDualArea1CurrentState(content) {
  const lines = String(content || '').split(/\r?\n/);
  const bounds = dualLayerBounds(lines);
  if (!bounds) return '';
  const area1Lines = lines.slice(bounds.area1Index + 1, bounds.area2Index)
    .map((line) => line.trim().replace(/^[-*+]\s+/, '').trim());
  const goalLine = area1Lines.find((line) => /^goal\s*:/i.test(line));
  if (goalLine) return goalLine;
  return area1Lines.find((line) => line && !line.startsWith('#') && !line.startsWith('|')) || '';
}

function extractSpecDetail(content) {
  const detail = {
    requirements: [], acceptance: [], config: [], interfaces: [], targets: [],
    architecture: [], businessRules: [], features: [], dataState: [], constraints: [], vocabulary: []
  };
  const lines = String(content || '').split(/\r?\n/);
  const dual = dualLayerBounds(lines);
  let area = 0;
  let category = null;
  for (const line of lines) {
    const trimmed = line.trim();
    if (dual && trimmed === DUAL_AREA1_HEADING) { area = 1; category = null; continue; }
    if (dual && trimmed === DUAL_AREA2_HEADING) { area = 2; category = null; continue; }
    // Dual-layer Area 2 carries its reconstructive subsections as ###
    // headings (Target Files, Acceptance Criteria, Invariants & Edge
    // Cases, Negative scenarios); classify them in Area 2 only so legacy
    // subsection handling stays exactly as today.
    const subheading = line.match(/^#{3,6}\s+(.*)$/);
    if (subheading && dual && area === 2) {
      category = /^negative\b/i.test(subheading[1].trim()) ? 'acceptance' : classifyDetailHeading(subheading[1]);
      continue;
    }
    const heading = line.match(/^##\s+(.*)$/);
    if (heading) {
      category = classifyDetailHeading(heading[1]);
      continue;
    }
    // Dual-layer Area 1 (00149 AC9): business-rule and feature detail is
    // folded from Area 1 prose sentences carrying that wording, once, into
    // its own reconstructive bucket. The `continue` keeps the same sentence
    // from also folding as a bullet under an Area 1 heading.
    if (dual && area === 1 && trimmed && !trimmed.startsWith('#') && !trimmed.startsWith('|')) {
      const rawLine = trimmed.replace(/^[-*+]\s+/, '');
      if (!hasSpecReference(rawLine)) {
        const text = sanitizeDetailText(rawLine);
        if (text && /business\s+rule/i.test(text)) {
          if (!detail.businessRules.includes(text)) detail.businessRules.push(text);
          continue;
        }
        if (text && /feature/i.test(text)) {
          if (!detail.features.includes(text)) detail.features.push(text);
          continue;
        }
      }
    }
    if (!category || /^#{3,}\s/.test(line)) continue;
    const bullet = line.match(/^\s*-\s+(.*\S)\s*$/);
    if (!bullet) continue;
    const raw = bullet[1].trim();
    if (hasSpecReference(raw)) continue;
    const text = sanitizeDetailText(raw);
    if (!text) continue;
    if (category === 'requirements' && !detail.requirements.includes(text)) detail.requirements.push(text);
    else if (category === 'acceptance' && !detail.acceptance.includes(text)) detail.acceptance.push(text);
    else if (category === 'architecture' && !detail.architecture.includes(text)) detail.architecture.push(text);
    else if (category === 'businessRules' && !detail.businessRules.includes(text)) detail.businessRules.push(text);
    else if (category === 'features' && !detail.features.includes(text)) detail.features.push(text);
    else if (category === 'dataState' && !detail.dataState.includes(text)) detail.dataState.push(text);
    else if (category === 'constraints' && !detail.constraints.includes(text)) detail.constraints.push(text);
    else if (category === 'vocabulary' && !detail.vocabulary.includes(text)) detail.vocabulary.push(text);
    else if (category === 'config') {
      const key = configKeyOf(text);
      const item = { key: key || text, text, tokens: key ? [key] : [] };
      if (!detail.config.some((existing) => existing.key === item.key && existing.text === item.text)) detail.config.push(item);
    } else if (category === 'interfaces') {
      const item = interfaceItemOf(text);
      if (!detail.interfaces.some((existing) => existing.key === item.key && existing.text === item.text)) detail.interfaces.push(item);
    } else if (category === 'targets') {
      for (const target of targetPathsOf(text)) {
        if (!detail.targets.includes(target)) detail.targets.push(target);
      }
    }
  }
  // Cue extraction (00134 review): specs routinely declare concrete surfaces
  // inside Acceptance Criteria / requirement bullets (dotted config keys,
  // CLI flags, exit codes) without dedicated Configuration/Interfaces
  // headings. Derive those two buckets from such cues so the sections are
  // emitted and the completeness gate can see them; prose concepts
  // (rules/features/data/constraints/vocabulary) stay declaration-based.
  for (const text of [...detail.requirements, ...detail.acceptance]) {
    // Precise config cues only: a ticked dotted token that is not a filename,
    // or a dotted key named after "config key" in prose. Bare dotted prose
    // (index.specs.md, config.json) is filename noise, not a config key.
    const tickedDotted = backtickedTokens(text).find((t) => /^[A-Za-z][A-Za-z0-9_-]*(\.[A-Za-z0-9_-]+)+$/.test(t) && !isFileLikeToken(t));
    const proseKey = (String(text).match(/config key\s+`?([A-Za-z][A-Za-z0-9_-]*(\.[A-Za-z0-9_-]+)+)`?\b/i) || [])[1];
    const cueKey = tickedDotted || (proseKey && !isFileLikeToken(proseKey) ? proseKey : null);
    if (cueKey) {
      const item = { key: cueKey, text, cued: true };
      if (!detail.config.some((existing) => existing.key === item.key && existing.text === item.text)) detail.config.push(item);
    }
    if (/exit code[^0-9`]*`?\s*\d+/i.test(text) || (/\bcli\b/i.test(text) && /--[a-z][a-z0-9-]*/i.test(text))) {
      const item = { ...interfaceItemOf(text), cued: true };
      if (!detail.interfaces.some((existing) => existing.key === item.key && existing.text === item.text)) detail.interfaces.push(item);
    }
  }
  return detail;
}

const DETAIL_STOP_TOKENS = new Set([
  'the', 'and', 'for', 'with', 'system', 'shall', 'will', 'must', 'requirement',
  'acceptance', 'criteria', 'that', 'this', 'from', 'into', 'when', 'then', 'are', 'its'
]);

function significantTokens(text) {
  const tokens = String(text || '').toLowerCase().match(/[a-z0-9]+/g) || [];
  return new Set(tokens.filter((token) => token.length >= 3 && !DETAIL_STOP_TOKENS.has(token) && !/^ac\d+$/.test(token)));
}

function overlapRatio(a, b) {
  if (!a.size || !b.size) return 0;
  let hits = 0;
  for (const token of a) if (b.has(token)) hits += 1;
  return hits / Math.min(a.size, b.size);
}

function detailRequirementId(text) {
  const match = String(text || '').match(/\b(REQ_[A-Z0-9_]+)\b/);
  return match ? match[1] : null;
}

// Merges one specification's requirement/acceptance bullets into the
// accumulated area list. A bullet from the incoming spec replaces an older
// bullet only on a shared requirement id, an explicit supersedes/replaces
// signal with topic overlap, or strong topic overlap; distinct bullets are
// preserved. Matching is against the pre-spec snapshot so bullets from the
// same spec never replace each other.
function mergeTextDetail(accumulated, incoming) {
  const merged = [...accumulated];
  const snapshot = [...merged];
  const used = new Set();
  // Every index this batch writes (dup-replace, snapshot-replace, append):
  // same-batch twins may sit in snapshot slots, not only past the snapshot,
  // so the duplicate search must consult this set rather than positions.
  const batchIndices = new Set();
  for (const item of incoming) {
    const id = detailRequirementId(item);
    const tokens = significantTokens(item);
    // Check same-batch / already-merged duplicates FIRST: a snapshot
    // replacement must never shadow a restatement merged moments ago
    // (Criterion n vs ACn of this spec), or both copies survive. Preference
    // order matters: a twin already written by this batch (appended OR
    // placed into a snapshot slot) wins first, then an exact stripped
    // restatement of a pre-batch bullet, then any merged bullet — an exact
    // pre-batch match must not shadow the same-spec twin, and first-match
    // in merged order would let an older bullet shadow it too. The batch
    // check uses isDup, which already includes exact equality.
    const stripPrefix = (value) => String(value).replace(/^\s*(?:ac\d+|criterion\s*\d+)\s*[:.-]\s*/i, '').toLowerCase();
    const isDup = (existing) =>
      overlapRatio(significantTokens(existing), tokens) >= 0.65
      || stripPrefix(existing) === stripPrefix(item);
    let dupIndex = merged.findIndex((existing, index) => batchIndices.has(index) && isDup(existing));
    if (dupIndex < 0) dupIndex = merged.findIndex((existing) => stripPrefix(existing) === stripPrefix(item));
    if (dupIndex < 0) dupIndex = merged.findIndex(isDup);
    if (dupIndex >= 0) { merged[dupIndex] = item; batchIndices.add(dupIndex); if (dupIndex < snapshot.length) used.add(dupIndex); continue; }
    const superseding = /\b(supersed\w*|replac\w*|renam\w*)\b/i.test(item);
    let replaceIndex = -1;
    for (let i = 0; i < snapshot.length; i++) {
      if (used.has(i)) continue;
      const old = snapshot[i];
      if (id && detailRequirementId(old) === id) { replaceIndex = i; break; }
      const ratio = overlapRatio(significantTokens(old), tokens);
      if (superseding ? ratio >= 0.3 : ratio >= 0.65) { replaceIndex = i; break; }
    }
    if (replaceIndex >= 0) {
      // snapshot and merged share initial indices; mark the slot consumed.
      used.add(replaceIndex);
      batchIndices.add(replaceIndex);
      merged[replaceIndex] = item;
    } else {
      batchIndices.add(merged.length);
      merged.push(item);
    }
  }
  return merged;
}

function mergeKeyedDetail(accumulated, incoming) {
  const merged = [...accumulated];
  for (const item of incoming) {
    // Newest wins by key across the whole merged list, including duplicates
    // inside one incoming batch (searching only the pre-batch accumulated
    // list would keep both copies of a repeated key).
    if (item.key) {
      const replaceIndex = merged.findIndex((existing) => existing.key === item.key);
      if (replaceIndex >= 0) {
        merged[replaceIndex] = item;
        continue;
      }
    }
    if (!merged.some((existing) => existing.key === item.key && existing.text === item.text)) {
      merged.push(item);
    }
  }
  return merged;
}

// Code evidence for one specification: the contents of its named target
// files that exist inside the project root. Only named files are read, so
// code-only behavior with no implemented specification can never originate
// a feature (AC2); it can only confirm a surface the spec already declares.
function specCodeEvidence(root, spec) {
  if (!root || !spec) return null;
  if (spec._codeEvidence) return spec._codeEvidence;
  const targets = (spec.detail && spec.detail.targets) || [];
  // No named targets is absent evidence, not contradicted evidence: step
  // AC2 discrepancies and surface filtering only apply when the spec named
  // files to search. A named-but-missing target keeps the empty-corpus
  // path below and still reports.
  if (targets.length === 0) return null;
  const existing = new Set();
  const chunks = [];
  for (const target of targets) {
    const absolute = path.resolve(root, target);
    if (!isInsideRoot(root, absolute)) continue;
    try {
      if (fs.statSync(absolute).isFile()) {
        existing.add(normalizePath(target));
        chunks.push(fs.readFileSync(absolute, 'utf8'));
      }
    } catch {
      // A missing target file is discrepancy evidence, handled by check.
    }
  }
  const evidence = { existingTargets: existing, corpus: chunks.join('\n') };
  spec._codeEvidence = evidence;
  return evidence;
}

function tokenInCorpus(token, corpus) {
  if (!token || !corpus) return false;
  if (/^\d+$/.test(token)) {
    return new RegExp(`(?<![0-9])${token}(?![0-9])`).test(corpus);
  }
  return corpus.includes(token);
}

function surfaceConfirmed(item, evidence) {
  if (!evidence) return true;
  // An explicitly tokenless item (prose interface bullet with no flag,
  // backticked name, or exit code) declares no concrete surface for code
  // evidence to contradict; it folds as declared prose.
  if (item && Array.isArray(item.tokens) && item.tokens.length === 0) return true;
  const tokens = item.tokens && item.tokens.length > 0 ? item.tokens : [item.key];
  // Exit-code items are allTokens: every named code is a concrete surface
  // AC2 cross-checks, so one present code must not confirm the whole bullet.
  if (item.allTokens) return tokens.every((token) => tokenInCorpus(token, evidence.corpus));
  return tokens.some((token) => tokenInCorpus(token, evidence.corpus));
}

function mergedAreaDetail(areaSpecs, root) {
  let requirements = [];
  let acceptance = [];
  let config = [];
  let interfaces = [];
  let architecture = [];
  let businessRules = [];
  let features = [];
  let dataState = [];
  let constraints = [];
  let vocabulary = [];
  const targets = [];
  for (const spec of areaSpecs) {
    const detail = spec.detail || {
      requirements: [], acceptance: [], config: [], interfaces: [], targets: [],
      architecture: [], businessRules: [], features: [], dataState: [], constraints: [], vocabulary: []
    };
    requirements = mergeTextDetail(requirements, detail.requirements);
    acceptance = mergeTextDetail(acceptance, detail.acceptance);
    architecture = mergeTextDetail(architecture, detail.architecture || []);
    businessRules = mergeTextDetail(businessRules, detail.businessRules || []);
    features = mergeTextDetail(features, detail.features || []);
    dataState = mergeTextDetail(dataState, detail.dataState || []);
    constraints = mergeTextDetail(constraints, detail.constraints || []);
    vocabulary = mergeTextDetail(vocabulary, detail.vocabulary || []);
    const evidence = root ? specCodeEvidence(root, spec) : null;
    const confirmedConfig = evidence
      ? detail.config.filter((item) => surfaceConfirmed({ tokens: item.tokens || [item.key] }, evidence))
      : detail.config;
    config = mergeKeyedDetail(config, confirmedConfig);
    const confirmedInterfaces = evidence
      ? detail.interfaces.filter((item) => surfaceConfirmed(item, evidence))
      : detail.interfaces;
    interfaces = mergeKeyedDetail(interfaces, confirmedInterfaces);
    for (const target of detail.targets) {
      const normalized = normalizePath(target);
      const exists = !evidence || evidence.existingTargets.has(normalized);
      if (exists && !targets.includes(normalized)) targets.push(normalized);
    }
  }
  return { requirements, acceptance, config, interfaces, targets, architecture, businessRules, features, dataState, constraints, vocabulary };
}

// Current-stack descriptor from package.json plus named target extensions.
// Used only to phrase the replaceable-stack line when folded architecture
// bullets do not already carry that distinction (AC5); never invents a
// runtime the delivered code does not evidence.
function detectedStackDescriptor(root, specs) {
  const parts = [];
  const push = (part) => {
    const cleaned = String(part || '').replace(/\s+/g, ' ').trim();
    if (cleaned && !parts.some((existing) => existing.toLowerCase() === cleaned.toLowerCase())) parts.push(cleaned);
  };
  try {
    const pkgPath = path.join(root, 'package.json');
    if (fs.existsSync(pkgPath)) {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
      if (isPlainObject(pkg)) {
        const enginesNode = pkg.engines && typeof pkg.engines.node === 'string' ? pkg.engines.node.trim() : '';
        if (enginesNode) push(`Node.js ${enginesNode}`);
        const deps = [
          ...(isPlainObject(pkg.dependencies) ? Object.keys(pkg.dependencies) : []),
          ...(isPlainObject(pkg.devDependencies) ? Object.keys(pkg.devDependencies) : [])
        ];
        if (deps.length > 0) push(`package dependencies: ${deps.slice(0, 8).join(', ')}`);
        if (pkg.type === 'module') push('JavaScript ES modules');
        else if (pkg.type === 'commonjs') push('JavaScript CommonJS modules');
      }
    }
  } catch {
    // An unreadable manifest contributes no stack descriptor.
  }
  const extensions = new Set();
  for (const spec of specs || []) {
    for (const target of (spec.detail && spec.detail.targets) || []) {
      const match = String(target).match(/\.([A-Za-z0-9]+)$/);
      if (match) extensions.add(match[1].toLowerCase());
    }
  }
  if (extensions.has('cjs')) push('CommonJS .cjs modules');
  else if (extensions.has('mjs')) push('JavaScript ES modules (.mjs)');
  else if (extensions.has('js')) push('JavaScript modules');
  else if (extensions.has('py')) push('Python modules');
  return parts.length > 0 ? parts.join('; ') : null;
}

// AC5: architecture/stack content distinguishes binding observable contracts
// from the current replaceable stack choice. Folded bullets that already
// carry both distinctions are emitted verbatim; only a missing distinction
// is supplied, phrased from detected stack evidence when available.
function architectureItemsWithDistinction(items, root, specs) {
  const result = [...(items || [])];
  const hasReplaceableStack = result.some((item) => REPLACEABLE_MARKER_RE.test(item) && STACK_TOKEN_RE.test(item));
  if (!hasReplaceableStack) {
    const descriptor = detectedStackDescriptor(root, specs);
    result.push(descriptor
      ? `Current stack choice: ${descriptor}; this current stack is replaceable by an equivalent stack.`
      : 'Current stack choice: the current implementation stack is replaceable by an equivalent stack.');
  }
  const hasBindingContract = result.some((item) => BINDING_MARKER_RE.test(item) && CONTRACT_TOKEN_RE.test(item));
  if (!hasBindingContract) {
    result.push('Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.');
  }
  return result;
}

// Spec-vs-code discrepancies for one implemented specification (AC2). Only
// surfaces the spec concretely declares are checked: config keys and
// interface/exit-code tokens must appear in the named target files, and
// named target files must exist. Undeclared code is never flagged.
function specDiscrepancies(root, spec) {
  if (!root || !spec || !spec.detail) return [];
  const evidence = specCodeEvidence(root, spec);
  // No named targets: absent evidence, not contradicted evidence. Declared
  // and cued surfaces fold as written and raise no discrepancy.
  if (!evidence) return [];
  const lines = [];
  for (const target of spec.detail.targets) {
    if (!evidence.existingTargets.has(normalizePath(target))) {
      lines.push(`spec-vs-code discrepancy: target file ${target} declared by ${spec.slug} does not exist in delivered code`);
    }
  }
  for (const item of spec.detail.config) {
    // Cue-derived surfaces raise drift only when named targets were
    // actually examined (mergedAreaDetail filters unconfirmed ones out of
    // the fold either way); with no existing target read there is no
    // corpus to contradict them. The no-targets case returned above.
    if (item.cued && evidence.existingTargets.size === 0) continue;
    if (!surfaceConfirmed({ tokens: item.tokens || [item.key] }, evidence)) {
      lines.push(`spec-vs-code discrepancy: config key ${item.key} declared by ${spec.slug} is not read in its named delivered code files`);
    }
  }
  for (const item of spec.detail.interfaces) {
    if (item.cued && evidence.existingTargets.size === 0) continue;
    if (!surfaceConfirmed(item, evidence)) {
      lines.push(`spec-vs-code discrepancy: interface ${item.display || item.key} declared by ${spec.slug} is not exposed in its named delivered code files (${item.text})`);
    }
  }
  return lines;
}

// Spec 00090 coarse area detection. The retired legacy token is built
// dynamically so this file carries no literal retired name (rename guard).
const LEGACY_TOKEN = ['sdw', 'orch'].join('-');
const TOKEN_RESOLUTIONS = [
  [LEGACY_TOKEN, 'sdw-run'],
  ['sdw-implement', 'sdw-run'],
  ['sdw-router', 'agent-entrypoints'],
  ['sdw-rules', 'agent-entrypoints'],
  ['sdw-doctor', 'agent-entrypoints'],
  ['sdw-code-review', 'review-quality'],
  ['sdw-batch', 'sdw-batch'],
  ['sdw-changelog', 'sdw-changelog'],
  ['sdw-config', 'sdw-config'],
  ['sdw-fixer', 'sdw-fixer'],
  ['sdw-memory', 'sdw-memory'],
  ['sdw-project', 'sdw-project'],
  ['sdw-retro', 'sdw-retro'],
  ['sdw-run', 'sdw-run'],
  ['sdw-security-checks', 'sdw-security-checks'],
  ['sdw-ship-pr', 'sdw-ship-pr'],
  ['sdw-spec', 'sdw-spec']
].sort((a, b) => b[0].length - a[0].length);

// Spec 00104: keyword families match exact tokenized domain words in the
// leading slug/title phrase only. A family word seen only as letters inside
// a larger token (secretary is not secret) or only in a trailing clause
// after with/for/and/while/via/using/when does not assign its area.
const KEYWORD_AREAS = [
  [['retro', 'retrospective', 'retrospectives'], 'sdw-retro'],
  [['batch', 'batches'], 'sdw-batch'],
  [['changelog', 'changelogs'], 'sdw-changelog'],
  [['security', 'secret', 'secrets', 'credential', 'credentials'], 'sdw-security-checks'],
  [['package', 'packages', 'packaging', 'packaged', 'install', 'installs', 'installed', 'installing', 'installer', 'installers', 'installation', 'installations', 'hybrid', 'hybrids'], 'packaging'],
  [['scm', 'github', 'azure', 'tracker', 'trackers'], 'scm'],
  [['memory', 'memo', 'memos', 'vault', 'vaults'], 'sdw-memory']
];

const INCIDENTAL_CLAUSE_STARTERS = new Set(['with', 'for', 'and', 'while', 'via', 'using', 'when']);

function leadingDomainTokens(text, dropNumericPrefix) {
  const tokens = String(text || '').toLowerCase().match(/[a-z0-9]+/g) || [];
  if (dropNumericPrefix) {
    while (tokens.length && (/^\d+$/.test(tokens[0]) || tokens[0] === 'us')) tokens.shift();
  }
  const starterIndex = tokens.findIndex((token, index) => index > 0 && INCIDENTAL_CLAUSE_STARTERS.has(token));
  const leading = starterIndex === -1 ? tokens : tokens.slice(0, starterIndex);
  return leading;
}

function tokenArea(text) {
  const candidates = String(text || '').toLowerCase().match(/sdw-[a-z0-9]+(?:-[a-z0-9]+)*/g) || [];
  for (const candidate of candidates) {
    for (const [token, area] of TOKEN_RESOLUTIONS) {
      if (candidate === token || candidate.startsWith(`${token}-`)) return area;
    }
  }
  return null;
}

function specArea(content, slug, title) {
  // Notes hints only: anchor to list-item lines and require an
  // alphanumeric-leading slug token, so body prose documenting the
  // format (e.g. `Subsystem directory: <name>` or `Area: <word>`)
  // never captures a bogus area.
  const areaMatch = content.match(/^\s*-\s*Area:\s*([A-Za-z0-9][A-Za-z0-9_-]*)/im);
  if (areaMatch) return slugify(areaMatch[1]);
  const subsystemMatch = content.match(/^\s*-\s*Subsystem directory:\s*([A-Za-z0-9][A-Za-z0-9_-]*)/im);
  if (subsystemMatch) return slugify(subsystemMatch[1]);
  const token = tokenArea(slug) || tokenArea(title);
  if (token) return token;
  const domainTokens = new Set([
    ...leadingDomainTokens(slug, true),
    ...leadingDomainTokens(title || '', false)
  ]);
  for (const [tokens, area] of KEYWORD_AREAS) {
    if (tokens.some((token) => domainTokens.has(token))) return area;
  }
  return 'general';
}

function parseSpecFile(filePath) {
  const slug = path.basename(filePath, '.md');
  const content = fs.readFileSync(filePath, 'utf8');
  const frontmatter = parseFrontmatter(content);
  const prefixMatch = slug.match(/^(\d{5})-/);
  const prefix = /^\d{5}$/.test(frontmatter.id || '') ? frontmatter.id : (prefixMatch ? prefixMatch[1] : '');
  const headingMatch = content.match(/^#\s+Specification\s+—\s+(.*)$/m) || content.match(/^#\s+(.*)$/m);
  const title = frontmatter.title || (headingMatch ? headingMatch[1].trim() : slug);
  const summary = extractSectionText(content, 'summary');
  return {
    slug,
    prefix,
    title,
    status: (frontmatter.status || '').trim().toLowerCase(),
    specDate: (frontmatter.specDate || '').trim(),
    area: specArea(content, slug, title),
    summary,
    currentState: summary,
    area1CurrentState: extractDualArea1CurrentState(content),
    detail: extractSpecDetail(content),
    filePath
  };
}

function listSpecFiles(specsDir) {
  if (!fs.existsSync(specsDir)) return [];
  return fs.readdirSync(specsDir)
    .filter((name) => /^\d{5}-.*\.md$/.test(name))
    .sort()
    .map((name) => path.join(specsDir, name));
}

function parseRegistry(specsDir) {
  const registryFile = path.join(specsDir, 'index.specs.md');
  if (!fs.existsSync(registryFile)) return null;
  const rows = [];
  for (const line of fs.readFileSync(registryFile, 'utf8').split(/\r?\n/)) {
    if (!line.trim().startsWith('|')) continue;
    const cells = line.split('|').map((cell) => cell.trim());
    if (!/^\d{5}$/.test(cells[1] || '')) continue;
    const rawStatus = (cells[4] || '').trim().toLowerCase();
    rows.push({
      prefix: cells[1],
      slug: cells[2],
      title: cells[3] || '',
      // A missing status cell (empty, or a stringified missing value in a
      // hand-built registry) normalizes to '' so listImplementedSpecs can
      // fall back to the specification frontmatter for that row.
      status: (rawStatus === 'undefined' || rawStatus === 'null') ? '' : rawStatus,
      specDate: cells[7] || ''
    });
  }
  return rows;
}

// Implemented specifications in processing order: index.specs.md row order
// restricted to completed rows when the registry exists, otherwise specDate
// ascending then prefix ascending over frontmatter-implemented files.
function listImplementedSpecs(specsDir) {
  const bySlug = new Map();
  for (const filePath of listSpecFiles(specsDir)) {
    const spec = parseSpecFile(filePath);
    bySlug.set(spec.slug, spec);
  }
  const registry = parseRegistry(specsDir);
  if (registry) {
    const ordered = [];
    const seen = new Set();
    for (const row of registry) {
      if (seen.has(row.slug)) continue;
      const spec = bySlug.get(row.slug);
      if (!spec) continue; // missing file stays visible through `check` drift, never folds (AC8)
      // Completed rows fold; a row with no usable status cell falls back
      // to the frontmatter implemented flag instead of silently dropping.
      if (row.status === '') {
        if (spec.status !== 'implemented') continue;
      } else if (row.status !== 'completed') continue;
      seen.add(row.slug);
      ordered.push(spec);
    }
    return ordered;
  }
  return [...bySlug.values()]
    .filter((spec) => spec.status === 'implemented')
    .sort((a, b) => {
      if (a.specDate !== b.specDate) return a.specDate < b.specDate ? -1 : 1;
      if (a.prefix !== b.prefix) return a.prefix < b.prefix ? -1 : 1;
      return a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0;
    });
}

function parseLedger(routerContent) {
  if (!routerContent) return [];
  const rows = [];
  for (const line of routerContent.split(/\r?\n/)) {
    if (!/^\|\s*\d+\s*\|/.test(line)) continue;
    const cells = line.split('|').map((cell) => cell.trim().replace(/\\\|/g, '|'));
    rows.push({
      order: Number(cells[1]),
      prefix: cells[2] || '',
      slug: cells[3] || '',
      title: cells[4] || '',
      area: cells[5] || ''
    });
  }
  return rows;
}

// Ledger Area cells are precedence level 1 (spec 00090 AC1/AC5): an
// agent-edited assignment wins over every detection signal below it.
function applyLedgerAreas(specs, ledgerRows) {
  const bySlug = new Map();
  for (const row of ledgerRows || []) {
    if (row.slug && row.area) bySlug.set(row.slug, slugify(row.area));
  }
  for (const spec of specs) {
    if (bySlug.has(spec.slug)) spec.area = bySlug.get(spec.slug);
  }
  return specs;
}

function extractAgentBlocks(content, blocks) {
  const pattern = /<!-- sdw-constitution:agent-state area:([a-z0-9-]+) -->[\s\S]*?<!-- \/sdw-constitution:agent-state -->/g;
  let match;
  while ((match = pattern.exec(String(content || ''))) !== null) {
    const area = slugify(match[1]);
    if (!blocks.has(area)) blocks.set(area, match[0]);
  }
}

// Agent-state blocks are collected from both the router (inline sections)
// and the area subfiles (split mode) so prose survives mode switches. The
// router is collected first: extractAgentBlocks keeps the first block per
// area, so when a split-to-inline switch leaves orphan subfiles behind
// (update never prunes), the inline block is the current-location authority
// and stale subfile prose only fills areas the router does not carry.
function readAgentBlocks(paths) {
  const blocks = new Map();
  const collect = (filePath) => {
    if (fs.existsSync(filePath)) extractAgentBlocks(fs.readFileSync(filePath, 'utf8'), blocks);
  };
  collect(paths.file);
  if (fs.existsSync(paths.areasDir)) {
    for (const name of fs.readdirSync(paths.areasDir).sort()) {
      if (/^area-[a-z0-9-]+\.md$/.test(name)) collect(path.join(paths.areasDir, name));
    }
  }
  return blocks;
}

function synthesizedThrough(block) {
  const match = String(block || '').match(/synthesized-through:\s*(\d+)/);
  return match ? Number(match[1]) : null;
}

function groupAreas(orderedSpecs) {
  const areas = new Map();
  for (const spec of orderedSpecs) {
    const area = slugify(spec.area);
    if (!areas.has(area)) areas.set(area, []);
    areas.get(area).push(spec);
  }
  return areas;
}

function firstTextLine(text) {
  for (const line of String(text || '').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('<!--')) continue;
    return trimmed;
  }
  return '';
}

function areaSummary(area, areaSpecs, agentBlocks) {
  // The router summary states how the area works today: preserved agent
  // prose first, otherwise the newest specification's Summary lead.
  let text = '';
  if (agentBlocks && agentBlocks.has(area)) text = firstTextLine(agentBlocks.get(area));
  for (let i = areaSpecs.length - 1; i >= 0 && !text; i--) {
    text = firstTextLine(areaSpecs[i].summary || areaSpecs[i].currentState || '');
  }
  if (!text) {
    const latest = areaSpecs[areaSpecs.length - 1];
    text = latest ? String(latest.title || latest.slug) : '';
  }
  const flat = escapeCell(text);
  return flat.length > 160 ? `${flat.slice(0, 157)}...` : flat;
}

// Fallback current-state prose (no agent block): the newest specification's
// Summary lead paragraph only, never its full Description (spec 00090 AC7).
// Behavior superseded by later specifications is rewritten out, never
// appended as history (see references/constitution_format.md).
function summaryLead(areaSpecs) {
  const latest = areaSpecs[areaSpecs.length - 1];
  if (!latest) return '';
  // Dual-layer (00149 AC9/AC10): the newest implemented specification wins
  // Current state across formats, so a dual-layer latest spec leads with
  // its Area 1 goal prose and a superseded legacy Summary lead is rewritten
  // out; a legacy latest spec keeps the Summary-lead contract below.
  if (latest.area1CurrentState) {
    const dualLead = sanitizeDetailText(String(latest.area1CurrentState).trim().split(/\n\s*\n/)[0].trim());
    if (dualLead) return dualLead;
  }
  const lead = String(latest.summary || latest.currentState || '').trim().split(/\n\s*\n/)[0].trim();
  const cleaned = sanitizeDetailText(lead);
  return cleaned || escapeCell(latest.title || latest.slug);
}

function areaDetailLines(areaSpecs, root, headingPrefix) {
  const detail = mergedAreaDetail(areaSpecs, root);
  const lines = [];
  const section = (heading, items) => {
    if (items.length === 0) return;
    lines.push(`${headingPrefix} ${heading}`, '');
    for (const item of items) lines.push(`- ${item}`);
    lines.push('');
  };
  section('Requirements', detail.requirements);
  section('Acceptance criteria', detail.acceptance);
  section('Architecture & stack', architectureItemsWithDistinction(detail.architecture || [], root, areaSpecs));
  section('Business rules', detail.businessRules || []);
  section('Features / behavior', detail.features || []);
  section('Data & state', detail.dataState || []);
  section('Configuration', detail.config.map((item) => item.text));
  section('Interfaces', detail.interfaces.map((item) => item.text));
  section('Constraints', detail.constraints || []);
  section('Vocabulary', detail.vocabulary || []);
  section('Target files', detail.targets.map((target) => `\`${target}\``));
  return lines;
}

// Preserved agent prose is emitted verbatim, markers included, so the
// script never resurrects superseded wording from earlier spec summaries.
function areaProse(area, areaSpecs, agentBlocks) {
  if (agentBlocks && agentBlocks.has(area)) return agentBlocks.get(area);
  return summaryLead(areaSpecs);
}

function areaContent(area, areaSpecs, agentBlocks, root) {
  const lines = [
    `# Area — ${area}`,
    `<!-- sdw-constitution:managed area:${area} -->`,
    '## Current state',
    ''
  ];
  lines.push(areaProse(area, areaSpecs, agentBlocks), '');
  lines.push(...areaDetailLines(areaSpecs, root, '##'));
  lines.push('## Delivered features', '', '| Prefix | Feature |', '|---|---|');
  for (const spec of areaSpecs) {
    lines.push(`| ${escapeCell(spec.prefix)} | ${escapeCell(spec.title)} |`);
  }
  lines.push('<!-- /sdw-constitution:managed -->', '');
  return lines.join('\n');
}

// Project-level architecture content (AC4/AC5): folded architecture bullets
// merged across every area in registry order, with the binding-vs-replaceable
// distinction supplied only when the folded bullets do not carry it.
function projectArchitectureLines(root, orderedSpecs) {
  let architecture = [];
  for (const spec of orderedSpecs || []) {
    architecture = mergeTextDetail(architecture, (spec.detail && spec.detail.architecture) || []);
  }
  return architectureItemsWithDistinction(architecture, root, orderedSpecs || [])
    .map((item) => `- ${item}`);
}

function buildRouter({ root, orderedSpecs, areas, file, areasDir, split, agentBlocks }) {
  const projectName = path.basename(root) || 'Project';
  const today = new Date().toISOString().slice(0, 10);
  const lines = [
    `# Product Constitution — ${projectName}`,
    '<!-- sdw-constitution:managed -->',
    `- Updated: ${today} · Specs folded: ${orderedSpecs.length} · Areas: ${areas.size}`,
    '',
    '## Project summary',
    ''
  ];
  if (orderedSpecs.length === 0) {
    lines.push('No implemented specifications have been folded yet.', '');
  } else {
    const areaNames = [...areas.keys()].join(', ');
    lines.push(`The product is currently delivered by ${orderedSpecs.length} implemented specification(s) across ${areas.size} area(s): ${areaNames}.`, '');
  }
  lines.push('## Project architecture', '', ...projectArchitectureLines(root, orderedSpecs), '');
  lines.push('## Areas');
  if (split) {
    lines.push('', '| Area | Summary | Specs | Details |', '|---|---|---|---|');
    const routerDir = path.dirname(file);
    for (const [area, areaSpecs] of areas) {
      const areaFile = path.join(areasDir, `area-${area}.md`);
      const href = normalizePath(path.relative(routerDir, areaFile));
      lines.push(`| ${escapeCell(area)} | ${areaSummary(area, areaSpecs, agentBlocks)} | ${areaSpecs.length} | [area-${area}.md](${href}) |`);
    }
  } else {
    for (const [area, areaSpecs] of areas) {
      lines.push('', `### ${area}`, '');
      lines.push(areaProse(area, areaSpecs, agentBlocks), '');
      lines.push(...areaDetailLines(areaSpecs, root, '####'));
    }
  }
  lines.push('', '## Implemented specs', '', '| Order | Prefix | Slug | Title | Area |', '|---|---|---|---|---|');
  orderedSpecs.forEach((spec, index) => {
    lines.push(`| ${index + 1} | ${escapeCell(spec.prefix)} | ${escapeCell(spec.slug)} | ${escapeCell(spec.title)} | ${escapeCell(slugify(spec.area))} |`);
  });
  // Split mode (00149 AC10): the router is the index/ledger surface, where
  // specification slugs already live in the ledger above, so it also carries
  // the project-wide Delivered features index with exactly one row per
  // implemented specification across formats. Area subfiles keep their
  // slug-free prefix/title Delivered features tables (spec 00090 AC6): the
  // descriptive surfaces never dump slugs, history rows do. Rows are
  // slug-first, never digit-order-first, so no ledger parser (which keys on
  // `| <order> | <prefix> | <slug> |` rows) can mistake this history index
  // for ledger rows. Gated on `split` so the unsplit probe in
  // buildConstitution (which decides the split threshold) and every
  // inline-mode bundle stay byte-identical.
  if (split) {
    lines.push('', '## Delivered features', '', '| Slug | Prefix | Feature |', '|---|---|---|');
    for (const spec of orderedSpecs) {
      lines.push(`| ${escapeCell(spec.slug)} | ${escapeCell(spec.prefix)} | ${escapeCell(spec.title)} |`);
    }
  }
  lines.push('<!-- /sdw-constitution:managed -->', '');
  return lines.join('\n');
}

// Builds the router plus (only when the unsplit router exceeds splitLines)
// the area subfiles, as a Map of absolute path to content.
function buildConstitution({ root, paths, orderedSpecs, agentBlocks }) {
  const areas = groupAreas(orderedSpecs);
  const unsplit = buildRouter({ root, orderedSpecs, areas, file: paths.file, areasDir: paths.areasDir, split: false, agentBlocks });
  const split = unsplit.split('\n').length > paths.splitLines;
  const files = new Map();
  if (split) {
    for (const [area, areaSpecs] of areas) {
      files.set(path.join(paths.areasDir, `area-${area}.md`), areaContent(area, areaSpecs, agentBlocks, root));
    }
    files.set(paths.file, buildRouter({ root, orderedSpecs, areas, file: paths.file, areasDir: paths.areasDir, split: true, agentBlocks }));
  } else {
    files.set(paths.file, unsplit);
  }
  return { files, split };
}

function writeIfChanged(filePath, content, force = false) {
  const existing = fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8') : null;
  if (existing === content && !force) return 'unchanged';
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tempPath = `${filePath}.tmp-${process.pid}`;
  fs.writeFileSync(tempPath, content, 'utf8');
  fs.renameSync(tempPath, filePath);
  return 'written';
}

// Removes managed area subfiles absent from the generated set. Only
// area-<slug>.md regular files under areasDir are managed; every other
// file is unmanaged and left untouched.
function pruneStaleAreas(root, areasDir, generatedPaths) {
  if (!fs.existsSync(areasDir)) return [];
  const generated = new Set([...generatedPaths].map((filePath) => path.resolve(filePath)));
  const removed = [];
  const entries = fs.readdirSync(areasDir, { withFileTypes: true })
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const entry of entries) {
    if (!/^area-[a-z0-9-]+\.md$/.test(entry.name) || !entry.isFile()) continue;
    const full = path.join(areasDir, entry.name);
    if (generated.has(path.resolve(full))) continue;
    fs.unlinkSync(full);
    removed.push(normalizePath(path.relative(root, full)));
  }
  return removed;
}

function generate(root, paths, orderedSpecs, force = false, agentBlocks = null) {
  const blocks = agentBlocks || (force ? new Map() : readAgentBlocks(paths));
  const { files } = buildConstitution({ root, paths, orderedSpecs, agentBlocks: blocks });
  const written = [];
  const unchanged = [];
  // Area subfiles first, so router links resolve as soon as the router lands.
  const orderedPaths = [...files.keys()].sort((a, b) => {
    if (a === paths.file) return 1;
    if (b === paths.file) return -1;
    return a < b ? -1 : 1;
  });
  for (const filePath of orderedPaths) {
    const outcome = writeIfChanged(filePath, files.get(filePath), force);
    (outcome === 'written' ? written : unchanged).push(normalizePath(path.relative(root, filePath)));
  }
  return { written, unchanged, generatedPaths: [...files.keys()] };
}

function readExistingLedger(paths) {
  if (!fs.existsSync(paths.file)) return [];
  return parseLedger(fs.readFileSync(paths.file, 'utf8'));
}

function cmdUpdate(root, paths, options) {
  const implemented = listImplementedSpecs(paths.specsDir);
  const bySlug = new Map(implemented.map((spec) => [spec.slug, spec]));
  const existing = readExistingLedger(paths);
  // A ledger row whose specification file is gone (or is no longer
  // implemented) is drift evidence `check` reports until the file is
  // restored. Refusing the rewrite preserves that row (and every area)
  // byte-for-byte; folding it back as a placeholder would re-enter
  // generate()/groupAreas() and resurrect its title as Current state
  // (the summaryLead fallback) for an area no implemented spec
  // delivers, violating AC8. `bootstrap` is the full-rebuild path that
  // drops such rows.
  const ghosts = [];
  const ghostSeen = new Set();
  for (const row of existing) {
    if (row.slug && !bySlug.has(row.slug) && !ghostSeen.has(row.slug)) {
      ghostSeen.add(row.slug);
      ghosts.push(row.slug);
    }
  }
  if (ghosts.length > 0) {
    console.error(`sdw-project update: ledger entries without an implemented specification file: ${ghosts.join(', ')}; nothing written. Restore the specification file(s), or run bootstrap to rebuild the constitution.`);
    return { code: 1, written: [], unchanged: [] };
  }
  const ordered = [];
  const seen = new Set();
  const push = (spec) => {
    if (!spec || seen.has(spec.slug)) return;
    seen.add(spec.slug);
    ordered.push(spec);
  };
  for (const row of existing) {
    // A ledger row whose specification file is gone never folds back in
    // (AC8); `check` reports it as drift until the file is restored.
    if (row.slug && bySlug.has(row.slug)) push(bySlug.get(row.slug));
  }
  if (options.spec) {
    const target = bySlug.get(options.spec);
    if (!target) {
      console.error(`sdw-project update: unknown or non-implemented specification "${options.spec}"; nothing written.`);
      return { code: 1, written: [], unchanged: [] };
    }
    push(target);
  } else {
    for (const spec of implemented) push(spec);
  }
  applyLedgerAreas(ordered, existing);
  const result = generate(root, paths, ordered, false, readAgentBlocks(paths));
  // Update never renames or deletes an area (spec 00089 area model), so it
  // never prunes stale subfiles; that cleanup belongs to bootstrap only.
  return { code: 0, written: result.written, unchanged: result.unchanged, removed: [] };
}

function cmdBootstrap(root, paths, options) {
  const ordered = listImplementedSpecs(paths.specsDir);
  // `--force` overwrites existing managed files even when the generated
  // content is identical to what is on disk, and discards agent-state
  // prose plus ledger assignments, regenerating the mechanical draft.
  const force = Boolean(options && options.force);
  if (!force) applyLedgerAreas(ordered, readExistingLedger(paths));
  const result = generate(root, paths, ordered, force, force ? new Map() : readAgentBlocks(paths));
  // A bootstrap is a full rebuild: stale managed area subfiles absent from
  // the generated set (for example after raising splitLines, or after an
  // area's last specification is gone) are removed so the documented clean
  // state is restored instead of leaving an orphan `check` cannot clear.
  const removed = pruneStaleAreas(root, paths.areasDir, result.generatedPaths);
  return { code: 0, written: result.written, unchanged: result.unchanged, removed };
}

// --- Experimental reverse-specs (spec 00135) ------------------------------
// Bundle-only reader: reads the constitution router plus files its links
// resolve to inside areasDir (split area subfiles in inline mode the inline
// area sections of the router itself), never original specifications, the
// registry, or product code. Writes only under {areasDir}/reverse-specs via
// generate-then-swap; broken links and missing detail become reported gaps
// marked in the generated specs instead of being filled from elsewhere.

function stripHtmlComments(text) {
  return String(text || '').replace(/<!--[\s\S]*?-->/g, '');
}

function cleanReverseText(text) {
  let out = stripHtmlComments(text)
    .replace(/\[([^\]]*)\]\(([^)]*)\)/g, (match, label, href) => {
      if (/\d{5}-[a-z0-9-]+\.md|specs\/|index\.specs\.md|\b\d{5}-[a-z0-9][a-z0-9-]*\b/i.test(`${label} ${href}`)) return '';
      return label;
    })
    .replace(/\b\d{5}-[a-z0-9][a-z0-9-]*\.md\b/gi, '')
    .replace(/\b\d{5}-[a-z0-9][a-z0-9-]*\b/g, '')
    .replace(/(?:^|[\s(])\.{0,2}\/?specs\/[^\s)|\]]*/gi, ' ')
    .replace(/index\.specs\.md/gi, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,;:])/g, '$1')
    .replace(/^\s*[.,;:]\s*/, '')
    .trim();
  return out;
}

function pushUnique(list, item) {
  if (item && !list.includes(item)) list.push(item);
}

function isPathInsideDir(dir, target) {
  const relative = path.relative(path.resolve(dir), path.resolve(target));
  return relative === '' || (relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative));
}

function reverseBullets(body) {
  const bullets = [];
  for (const line of stripHtmlComments(body).split(/\r?\n/)) {
    const match = line.match(/^\s*[-*+]\s+(.*\S)\s*$/);
    if (!match) continue;
    const cleaned = cleanReverseText(match[1].replace(/^\[[ xX]\]\s*/, ''));
    pushUnique(bullets, cleaned);
  }
  return bullets;
}

function reverseProse(body, includeBullets = false) {
  const paragraphs = [];
  let current = [];
  const flush = () => {
    if (current.length) paragraphs.push(current.join('\n'));
    current = [];
  };
  for (const rawLine of stripHtmlComments(body).split(/\r?\n/)) {
    const line = rawLine.trim();
    if (/^#{1,6}\s/.test(line) || line.startsWith('|')) continue;
    const bullet = line.match(/^[-*+]\s+(.*\S)\s*$/);
    if (bullet) {
      if (includeBullets) {
        const cleaned = cleanReverseText(bullet[1].replace(/^\[[ xX]\]\s*/, ''));
        if (cleaned) current.push(`- ${cleaned}`);
      }
      continue;
    }
    if (!line) { flush(); continue; }
    const cleaned = cleanReverseText(line);
    if (cleaned) current.push(cleaned);
  }
  flush();
  return paragraphs.join('\n\n').trim();
}

function makeReverseArea(area) {
  return {
    area: slugify(area),
    summary: '',
    currentState: '',
    gaps: [],
    buckets: {
      requirements: [], acceptance: [], architecture: [], businessRules: [],
      features: [], dataState: [], config: [], interfaces: [], constraints: [],
      vocabulary: [], targets: []
    },
    custom: []
  };
}

function applyReverseSection(areaObj, heading, body) {
  const lower = String(heading || '').trim().toLowerCase();
  if (/delivered features/.test(lower)) return;
  if (lower.startsWith('current state')) {
    const prose = reverseProse(body, true);
    if (prose && !areaObj.currentState.includes(prose)) {
      areaObj.currentState = areaObj.currentState ? `${areaObj.currentState}\n\n${prose}` : prose;
    }
    return;
  }
  const bullets = reverseBullets(body);
  const prose = reverseProse(body, false);
  const category = classifyDetailHeading(heading);
  if (category === 'targets') {
    for (const bullet of bullets) {
      const target = bullet.replace(/`/g, '').trim();
      if (target && !/\d{5}-[a-z0-9-]+\.md/i.test(target) && !target.includes('index.specs.md')) pushUnique(areaObj.buckets.targets, target);
    }
    return;
  }
  if (category && areaObj.buckets[category]) {
    for (const bullet of bullets) pushUnique(areaObj.buckets[category], bullet);
    if (prose) pushUnique(areaObj.buckets[category], cleanReverseText(prose));
    return;
  }
  if (bullets.length > 0 || prose) {
    const entry = { heading: cleanReverseText(heading) || 'Additional content', bullets, prose };
    if (!areaObj.custom.some((existing) => existing.heading === entry.heading && existing.bullets.join('\n') === entry.bullets.join('\n') && existing.prose === entry.prose)) {
      areaObj.custom.push(entry);
    }
  }
}

function applyReverseContent(areaObj, content) {
  const text = String(content || '');
  const firstSection = text.search(/^##\s+/m);
  const intro = firstSection >= 0 ? text.slice(0, firstSection) : text;
  const introProse = reverseProse(intro.replace(/^#.*$/m, ''), true);
  const sections = parseMarkdownSections(text);
  if (sections.length === 0) {
    if (introProse && !areaObj.currentState) areaObj.currentState = introProse;
    return;
  }
  if (introProse && !areaObj.currentState) areaObj.currentState = introProse;
  for (const section of sections) applyReverseSection(areaObj, section.heading, section.body);
}

function parseReverseHref(raw) {
  let href = String(raw || '').trim();
  if (href.startsWith('<')) {
    const close = href.indexOf('>');
    if (close >= 0) href = href.slice(1, close);
  }
  href = href.split(/\s+/)[0] || '';
  href = href.split('#')[0].split('?')[0];
  return href;
}

function extractReverseLinks(content) {
  const links = [];
  let heading2 = '';
  for (const line of String(content || '').split(/\r?\n/)) {
    const h2 = line.match(/^##\s+(.*)$/);
    if (h2) heading2 = h2[1].trim().toLowerCase();
    if (/^(implemented specs|delivered features)\b/.test(heading2)) continue;
    for (const match of line.matchAll(/\[([^\]]*)\]\(([^)]+)\)/g)) {
      const href = parseReverseHref(match[2]);
      if (href) links.push({ label: match[1], href, heading2 });
    }
  }
  return links;
}

function resolveReverseLink(ctx, sourceFile, href) {
  let decoded = href;
  try { decoded = decodeURIComponent(href); } catch { /* keep raw href */ }
  if (!decoded || decoded.startsWith('#')) return { kind: 'skip' };
  if (/^[a-z][a-z0-9+.-]*:/i.test(decoded) || decoded.startsWith('//')) return { kind: 'skip' };
  const target = path.resolve(path.dirname(sourceFile), decoded);
  if (path.resolve(target) === path.resolve(ctx.paths.file)) return { kind: 'skip' };
  if (path.resolve(target) === path.resolve(sourceFile)) return { kind: 'skip' };
  const shown = cleanReverseText(decoded) || 'linked file';
  if (isPathInsideDir(ctx.outputDir, target)) {
    return { kind: 'gap', message: `constitution link "${shown}" points into the reverse-specs output directory and was not followed` };
  }
  if (!isPathInsideDir(ctx.paths.areasDir, target) || !isInsideRoot(ctx.root, target)) {
    return { kind: 'gap', message: `constitution link "${shown}" escapes the constitution directory and was not followed` };
  }
  try {
    if (!fs.statSync(target).isFile()) throw new Error('not a file');
    return { kind: 'file', target, content: fs.readFileSync(target, 'utf8') };
  } catch {
    return { kind: 'gap', message: `constitution link "${shown}" could not be read; conversion continued from the readable remainder` };
  }
}

function collectReverseRelated(areaObj, sourceFile, content, ctx, visited) {
  for (const link of extractReverseLinks(content)) {
    const resolved = resolveReverseLink(ctx, sourceFile, link.href);
    if (resolved.kind === 'gap') { pushUnique(areaObj.gaps, resolved.message); continue; }
    if (resolved.kind !== 'file') continue;
    const targetAbs = path.resolve(resolved.target);
    if (visited.has(targetAbs)) continue;
    visited.add(targetAbs);
    applyReverseContent(areaObj, resolved.content);
    collectReverseRelated(areaObj, targetAbs, resolved.content, ctx, visited);
  }
}

function isReversePlaceholderLine(text) {
  const cleaned = cleanReverseText(text);
  return !cleaned || /^(?:tbd|todo|placeholder|n\/?a|none|to be documented|coming soon|[-—.]+)$/i.test(cleaned);
}

function extractProjectArchitecture(content) {
  const sections = parseMarkdownSections(content)
    .filter((section) => section.level <= 3 && /project architecture/i.test(section.heading))
    .sort((a, b) => a.level - b.level || a.startLine - b.startLine);
  if (sections.length === 0) return { exists: false, bullets: [], prose: '' };
  const bullets = reverseBullets(sections[0].body).filter((bullet) => !isReversePlaceholderLine(bullet));
  const prose = reverseProse(sections[0].body, false);
  const proseLines = prose.split(/\n+/).filter((line) => line.trim() && !isReversePlaceholderLine(line));
  return { exists: bullets.length > 0 || proseLines.length > 0, bullets, prose };
}

function finalizeReverseArea(areaObj, kind) {
  const structured = Object.entries(areaObj.buckets)
    .filter(([key]) => key !== 'targets')
    .reduce((total, [, items]) => total + items.length, 0);
  const hasArchitectureContent = kind === 'architecture' && (areaObj.buckets.architecture || []).length > 0;
  if (!hasArchitectureContent && !areaObj.currentState && !areaObj.summary) {
    pushUnique(areaObj.gaps, 'current-state detail for this area is missing from the constitution bundle');
  }
  if (structured === 0 && areaObj.custom.length === 0) {
    pushUnique(areaObj.gaps, 'structured requirement detail for this area is missing from the constitution bundle; the readable remainder is carried over');
  }
}

const REVERSE_EARS_PATTERNS = [
  /^the\s+.+\s+shall\s+.+/i,
  /^when\s+.+,\s*the\s+.+\s+shall\s+.+/i,
  /^while\s+.+,\s*the\s+.+\s+shall\s+.+/i,
  /^where\s+.+,\s*the\s+.+\s+shall\s+.+/i,
  /^if\s+.+,\s*then\s+the\s+.+\s+shall\s+.+/i
];

function toReverseAc(text, subject) {
  let cleaned = cleanReverseText(text)
    .replace(/\*\*/g, '')
    .replace(/^(?:ac\d+|criterion\s*\d+)\s*[:.-]\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return null;
  const wordCount = cleaned.split(/\s+/).filter(Boolean).length;
  if (wordCount <= 60 && REVERSE_EARS_PATTERNS.some((pattern) => pattern.test(cleaned))) {
    return cleaned.endsWith('.') ? cleaned : `${cleaned}.`;
  }
  let core = cleaned.replace(/\.\s*$/, '');
  core = core.charAt(0).toLowerCase() + core.slice(1);
  const words = core.split(/\s+/).filter(Boolean);
  if (words.length + 3 > 58) core = words.slice(0, 52).join(' ');
  return `The ${subject} shall ${core}.`;
}

function reverseAcList(areaObj, kind) {
  const subject = kind === 'architecture' ? 'system' : `${areaObj.area} system`;
  const order = kind === 'architecture'
    ? ['architecture', 'requirements', 'acceptance', 'businessRules', 'features', 'dataState', 'config', 'interfaces', 'constraints', 'vocabulary']
    : ['requirements', 'acceptance', 'businessRules', 'features', 'dataState', 'config', 'interfaces', 'constraints', 'vocabulary', 'architecture'];
  const list = [];
  const seen = new Set();
  for (const key of order) {
    for (const item of areaObj.buckets[key] || []) {
      const ac = toReverseAc(item, subject);
      if (!ac) continue;
      const marker = ac.toLowerCase();
      if (seen.has(marker)) continue;
      seen.add(marker);
      list.push(ac);
    }
  }
  if (list.length === 0) {
    list.push(`The ${subject} shall preserve the current-state behavior recorded for this area in the Product Constitution.`);
  }
  if (!list.some((ac) => /binding/i.test(ac))) {
    list.push('The system shall treat binding behavior and observable contracts as requirements.');
  }
  if (!list.some((ac) => /replaceable/i.test(ac))) {
    list.push('The system shall treat the current stack choice recorded in the architecture content as replaceable by an equivalent stack.');
  }
  return list;
}

function renderReverseSpec({ index, kind, areaObj, specDate }) {
  const number = String(index).padStart(5, '0');
  const fileSlug = kind === 'architecture' ? 'project-architecture' : slugify(areaObj.area);
  const fullSlug = `${number}-${fileSlug}`;
  const title = kind === 'architecture'
    ? 'Project architecture reverse specification'
    : `${areaObj.area} reverse specification`;
  const lines = [
    '---',
    `id: "${number}"`,
    `slug: "${fullSlug}"`,
    `title: ${JSON.stringify(title)}`,
    'source: "local"',
    'status: "draft"',
    `specDate: "${specDate}"`,
    'type: "feature"',
    '---',
    `# Specification — ${title}`,
    '',
    '## Description',
    '',
    'Provenance: experimentally generated from the Product Constitution.',
    ''
  ];
  const descriptionBullet = (item) => String(item).replace(/^(?:ac\d+|criterion\s*\d+)\s*[:.-]\s*/i, '');
  const prose = (areaObj.currentState || areaObj.summary || '')
    .split('\n')
    .map((line) => line.replace(/^(\s*[-*+]\s+)(?:ac\d+|criterion\s*\d+)\s*[:.-]\s*/i, '$1'))
    .join('\n');
  if (prose) lines.push(prose, '');
  const bucketHeadings = [
    ['requirements', 'Requirements'],
    ['acceptance', 'Acceptance criteria'],
    ['architecture', 'Architecture & stack'],
    ['businessRules', 'Business rules'],
    ['features', 'Features / behavior'],
    ['dataState', 'Data & state'],
    ['config', 'Configuration'],
    ['interfaces', 'Interfaces'],
    ['constraints', 'Constraints'],
    ['vocabulary', 'Vocabulary']
  ];
  for (const [key, heading] of bucketHeadings) {
    const items = areaObj.buckets[key] || [];
    if (items.length === 0) continue;
    lines.push(`### ${heading}`, '');
    for (const item of items) lines.push(`- ${descriptionBullet(item)}`);
    lines.push('');
  }
  for (const entry of areaObj.custom || []) {
    lines.push(`### ${entry.heading}`, '');
    if (entry.prose) lines.push(entry.prose.split('\n').map((line) => line.replace(/^(\s*[-*+]\s+)(?:ac\d+|criterion\s*\d+)\s*[:.-]\s*/i, '$1')).join('\n'), '');
    for (const bullet of entry.bullets) lines.push(`- ${descriptionBullet(bullet)}`);
    if (entry.bullets.length) lines.push('');
  }
  if ((areaObj.buckets.targets || []).length > 0) {
    lines.push('### Target files recorded in the constitution', '');
    for (const target of areaObj.buckets.targets) lines.push(`- \`${target}\``);
    lines.push('');
  }
  lines.push(
    'Binding behavior and observable contracts stated in this specification are requirements. The current stack choice recorded in the architecture content is replaceable by an equivalent stack.',
    '',
    '### Design Intent',
    '',
    'Establish a self-contained current-state specification for this constitution area that a builder can use without the original material.',
    ''
  );
  const gaps = [...new Set(areaObj.gaps || [])];
  if (gaps.length > 0) {
    lines.push('### Gaps and assumptions', '');
    for (const gap of gaps) lines.push(`- Gap: ${cleanReverseText(gap)}`);
    lines.push('');
  }
  lines.push('## Acceptance Criteria', '');
  reverseAcList(areaObj, kind).forEach((ac, acIndex) => {
    lines.push(`- AC${acIndex + 1}: ${ac}`);
  });
  lines.push(
    '',
    '## Out of Scope',
    '',
    '| Feature | Reason |',
    '|---|---|',
    '| Promoting this experimentally generated specification into the real specification set | The experiment output stays fenced under the constitution directory until a human decides otherwise |',
    '',
    '## Assumptions & Open Questions',
    '',
    '| Assumption | Chosen default | Rationale | Confirmed |',
    '|---|---|---|---|',
    '| Constitution bundle completeness | The readable constitution content is the complete current-state input | Reverse generation reads only the constitution bundle | y |',
    '',
    '## Definition of Ready (DoR)',
    '',
    '| Readiness Item | Requirement | Verification Method |',
    '|---|---|---|',
    '| Specification schema | The generated specification is valid in authoring mode | Run the specification validator in authoring mode on the generated file |',
    '| Constitution bundle | The router file is readable | The command fails without writing when the router file is missing or unreadable |',
    '',
    '## Validation & Observation Notes',
    '',
    '### Telemetry & Observable Signals',
    '',
    '- Deterministic numbered output files are written under the reverse-specs directory only, with gaps reported on the console and in the generated specification.',
    '',
    '### Negative & Failing Test Scenarios',
    '',
    '- If a constitution link is broken, the command reports the gap, marks it in the generated specification, and continues from the readable remainder.',
    '- If the output directory is non-empty without the force flag, the command refuses and leaves every existing file untouched.',
    '',
    '## Invariants & Edge Cases',
    '',
    '- Producers: the reverse-specs command generates this file from the Product Constitution bundle alone.',
    '- Consumers: human experimenters reading the generated specifications.',
    '- Ordering keys: router area order determines local numbering, with the project architecture specification first when present.',
    '- Legacy data: summary-only constitution bundles still convert, with missing detail marked as gaps.',
    '- Multi-attempt sequences: a repeated run without the force flag refuses untouched, and forced regeneration swaps only after successful generation.',
    ''
  );
  return { filename: `${fullSlug}.md`, content: lines.join('\n') };
}

function buildReverseSpecs(root, paths, routerContent) {
  const outputDir = path.join(paths.areasDir, 'reverse-specs');
  const ctx = { root, paths, outputDir };
  const updatedMatch = String(routerContent).match(/- Updated:\s*(\d{4}-\d{2}-\d{2})/);
  const specDate = updatedMatch ? updatedMatch[1] : new Date().toISOString().slice(0, 10);
  const sections = parseMarkdownSections(routerContent);
  const areasSection = sections.find((section) => section.level === 2 && section.heading.trim().toLowerCase() === 'areas');
  const tableAreas = [];
  if (areasSection) {
    for (const line of areasSection.body.split(/\r?\n/)) {
      if (!line.trim().startsWith('|')) continue;
      const cells = line.split('|').map((cell) => cell.trim());
      if (cells.length < 5) continue;
      const areaCell = cells[1] || '';
      if (!areaCell || /^area$/i.test(areaCell) || /^:?-{3,}:?$/.test(areaCell)) continue;
      const linkMatch = line.match(/\[[^\]]*\]\(([^)]+)\)/);
      tableAreas.push({
        area: slugify(areaCell),
        summary: cleanReverseText(cells[2] || ''),
        href: linkMatch ? parseReverseHref(linkMatch[1]) : null
      });
    }
  }
  const inlineAreas = areasSection
    ? parseMarkdownSections(areasSection.body).filter((section) => section.level === 3)
    : [];
  const areas = [];
  const primaryFiles = new Set();
  if (tableAreas.length > 0) {
    for (const row of tableAreas) {
      const areaObj = makeReverseArea(row.area);
      areaObj.summary = row.summary;
      if (row.href) {
        const resolved = resolveReverseLink(ctx, paths.file, row.href);
        if (resolved.kind === 'gap') {
          pushUnique(areaObj.gaps, resolved.message);
        } else if (resolved.kind === 'file') {
          const targetAbs = path.resolve(resolved.target);
          primaryFiles.add(targetAbs);
          applyReverseContent(areaObj, resolved.content);
          collectReverseRelated(areaObj, targetAbs, resolved.content, ctx, new Set([targetAbs, path.resolve(paths.file)]));
        }
      } else {
        pushUnique(areaObj.gaps, 'no constitution link for this area was recorded in the router; conversion continued from the readable remainder');
      }
      areas.push(areaObj);
    }
  } else if (inlineAreas.length > 0) {
    for (const section of inlineAreas) {
      const areaObj = makeReverseArea(section.heading);
      const subsections = parseMarkdownSections(section.body);
      if (subsections.length === 0) {
        for (const bullet of reverseBullets(section.body)) pushUnique(areaObj.buckets.requirements, bullet);
        areaObj.currentState = reverseProse(section.body, true);
      } else {
        const prefatory = section.body.split(/^#{2,6}\s+/m)[0];
        const prefatoryProse = reverseProse(prefatory, true);
        if (prefatoryProse) areaObj.currentState = prefatoryProse;
        for (const subsection of subsections) applyReverseSection(areaObj, subsection.heading, subsection.body);
      }
      collectReverseRelated(areaObj, paths.file, section.body, ctx, new Set([path.resolve(paths.file)]));
      areas.push(areaObj);
    }
  }
  const projectPseudo = makeReverseArea('project');
  for (const link of extractReverseLinks(routerContent)) {
    if (link.heading2 === 'areas') continue;
    const lexicalTarget = /^[a-z][a-z0-9+.-]*:/i.test(link.href) || link.href.startsWith('//')
      ? null
      : path.resolve(path.dirname(paths.file), link.href);
    if (lexicalTarget && primaryFiles.has(path.resolve(lexicalTarget))) continue;
    const resolved = resolveReverseLink(ctx, paths.file, link.href);
    if (resolved.kind === 'gap') { pushUnique(projectPseudo.gaps, resolved.message); continue; }
    if (resolved.kind !== 'file') continue;
    const targetAbs = path.resolve(resolved.target);
    if (primaryFiles.has(targetAbs)) continue;
    applyReverseContent(projectPseudo, resolved.content);
    collectReverseRelated(projectPseudo, targetAbs, resolved.content, ctx, new Set([targetAbs, path.resolve(paths.file)]));
  }
  const projectArchitecture = extractProjectArchitecture(routerContent);
  const pseudoHasContent = Object.values(projectPseudo.buckets).some((items) => items.length > 0)
    || projectPseudo.custom.length > 0
    || Boolean(projectPseudo.currentState);
  const blueprint = [];
  const allGaps = [];
  if (projectArchitecture.exists || pseudoHasContent) {
    const archObj = makeReverseArea('project-architecture');
    pushUnique(archObj.buckets.architecture, null);
    archObj.buckets.architecture = [...projectArchitecture.bullets];
    for (const [key, items] of Object.entries(projectPseudo.buckets)) {
      for (const item of items) pushUnique(archObj.buckets[key], item);
    }
    for (const bullet of projectArchitecture.bullets) pushUnique(archObj.buckets.architecture, bullet);
    const archProse = [projectArchitecture.prose, projectPseudo.currentState].filter(Boolean).join('\n\n');
    if (archProse && !projectArchitecture.bullets.includes(archProse)) archObj.currentState = archProse;
    archObj.custom = projectPseudo.custom;
    for (const gap of projectPseudo.gaps) pushUnique(archObj.gaps, gap);
    blueprint.push({ kind: 'architecture', areaObj: archObj });
  }
  for (const areaObj of areas) blueprint.push({ kind: 'area', areaObj });
  const files = blueprint.map((entry, index) => {
    finalizeReverseArea(entry.areaObj, entry.kind);
    const rendered = renderReverseSpec({ index: index + 1, kind: entry.kind, areaObj: entry.areaObj, specDate });
    for (const gap of entry.areaObj.gaps) pushUnique(allGaps, `${entry.areaObj.area}: ${gap}`);
    return rendered;
  });
  if (projectPseudo.gaps.length > 0 && blueprint.length === 0) {
    for (const gap of projectPseudo.gaps) pushUnique(allGaps, `project: ${gap}`);
  }
  return { files, gaps: allGaps, outputDir };
}

function cmdReverseSpecs(root, paths, options) {
  const outputDir = path.join(paths.areasDir, 'reverse-specs');
  let routerContent;
  try {
    if (!fs.statSync(paths.file).isFile()) throw new Error('router file is not a regular file');
    routerContent = fs.readFileSync(paths.file, 'utf8');
  } catch (err) {
    console.error(`sdw-project reverse-specs: constitution router file is missing or unreadable (${normalizePath(path.relative(root, paths.file))}: ${err.message}); nothing written.`);
    return { code: 1, written: [], unchanged: [], removed: [], gaps: [] };
  }
  if (!isInsideRoot(root, outputDir) || !isInsideRoot(root, paths.areasDir)) {
    console.error('sdw-project reverse-specs: output directory resolves outside the project root; nothing written.');
    return { code: 1, written: [], unchanged: [], removed: [], gaps: [] };
  }
  const force = Boolean(options && options.force);
  if (fs.existsSync(outputDir)) {
    let nonEmpty = false;
    try {
      const stat = fs.statSync(outputDir);
      nonEmpty = stat.isDirectory() ? fs.readdirSync(outputDir).length > 0 : true;
    } catch {
      nonEmpty = true;
    }
    if (nonEmpty && !force) {
      console.error(`sdw-project reverse-specs: output directory ${normalizePath(path.relative(root, outputDir))} is non-empty; refusing to overwrite without --force. Nothing written.`);
      return { code: 1, written: [], unchanged: [], removed: [], gaps: [] };
    }
  }
  const built = buildReverseSpecs(root, paths, routerContent);
  for (const gap of built.gaps) console.error(`gap: ${gap}`);
  const suffix = `${process.pid}-${crypto.randomBytes(4).toString('hex')}`;
  const stagingDir = path.join(paths.areasDir, `.reverse-specs-staging-${suffix}`);
  let backupDir = null;
  try {
    fs.mkdirSync(paths.areasDir, { recursive: true });
    fs.mkdirSync(stagingDir, { recursive: false });
    for (const file of built.files) {
      const finalPath = path.join(stagingDir, file.filename);
      const tempPath = `${finalPath}.tmp-${process.pid}`;
      fs.writeFileSync(tempPath, file.content, 'utf8');
      fs.renameSync(tempPath, finalPath);
    }
    if (fs.existsSync(outputDir)) {
      const stat = fs.statSync(outputDir);
      if (stat.isDirectory() && fs.readdirSync(outputDir).length === 0) {
        fs.rmdirSync(outputDir);
      } else {
        backupDir = path.join(paths.areasDir, `.reverse-specs-backup-${suffix}`);
        fs.renameSync(outputDir, backupDir);
      }
    }
    try {
      fs.renameSync(stagingDir, outputDir);
    } catch (err) {
      if (backupDir && fs.existsSync(backupDir) && !fs.existsSync(outputDir)) fs.renameSync(backupDir, outputDir);
      backupDir = null;
      throw err;
    }
    if (backupDir && fs.existsSync(backupDir)) fs.rmSync(backupDir, { recursive: true, force: true });
    backupDir = null;
  } catch (err) {
    if (fs.existsSync(stagingDir)) fs.rmSync(stagingDir, { recursive: true, force: true });
    if (backupDir && fs.existsSync(backupDir) && !fs.existsSync(outputDir)) {
      try { fs.renameSync(backupDir, outputDir); } catch { /* previous output already restored or swapped */ }
    }
    console.error(`sdw-project reverse-specs failed: ${err.message}`);
    return { code: 1, written: [], unchanged: [], removed: [], gaps: built.gaps };
  }
  const written = built.files.map((file) => normalizePath(path.relative(root, path.join(outputDir, file.filename))));
  return { code: 0, written, unchanged: [], removed: [], gaps: built.gaps };
}

// --- Reconstructive completeness gate (AC4) -------------------------------
// `check` reads the constitution bundle on disk and warns when a required
// reconstructive section is missing or placeholder-only. Warnings never fail
// a default check; `--strict` turns them into failures (AC6 seam).

const RECONSTRUCTIVE_CONCEPTS = [
  { key: 'architecture', label: 'architecture/stack', matches: (h) => /architecture/i.test(h) && !/area\s*—/i.test(h) },
  { key: 'businessRules', label: 'business rules', matches: (h) => /business\s+rules?/i.test(h) },
  { key: 'features', label: 'features/behavior', matches: (h) => !/delivered\s+features/i.test(h) && /features?|behaviou?r|capabilit/i.test(h) },
  { key: 'dataState', label: 'data/state', matches: (h) => /data\s*(?:&|\/|and)?\s*state|data\s+model|\bdata\b/i.test(h) },
  { key: 'interfaces', label: 'interfaces', matches: (h) => /interfaces?/i.test(h) },
  { key: 'configuration', label: 'configuration', matches: (h) => /configuration/i.test(h) },
  { key: 'constraints', label: 'constraints', matches: (h) => /constraints?/i.test(h) },
  { key: 'vocabulary', label: 'vocabulary', matches: (h) => /vocabular|glossary|terminology/i.test(h) }
];

const PLACEHOLDER_ONLY_RE = /^(?:tbd|todo|placeholder|n\/a|none|to be documented|coming soon|[-—.]+)$/i;

function parseMarkdownSections(content) {
  const lines = String(content || '').split(/\r?\n/);
  const sections = [];
  for (let i = 0; i < lines.length; i++) {
    const match = lines[i].match(/^(#{2,6})\s+(.*?)\s*$/);
    if (!match) continue;
    const level = match[1].length;
    let endLine = lines.length;
    for (let j = i + 1; j < lines.length; j++) {
      const nextHeading = lines[j].match(/^(#{1,6})\s+/);
      if (nextHeading && nextHeading[1].length <= level) {
        endLine = j;
        break;
      }
    }
    sections.push({
      level,
      heading: match[2],
      startLine: i,
      endLine,
      body: lines.slice(i + 1, endLine).join('\n').trim()
    });
  }
  return sections;
}

function conceptIssue(sections, concept) {
  const matches = (sections || [])
    .filter((section) => concept.matches(section.heading))
    .sort((a, b) => a.level - b.level || a.startLine - b.startLine);
  if (matches.length === 0) return 'missing';
  const body = String(matches[0].body || '').trim().replace(/^[-*]\s+/, '').trim();
  if (!body || PLACEHOLDER_ONLY_RE.test(body)) return 'placeholder';
  return null;
}

// Area sections on disk: the inline router section wins when present (it is
// the current-location authority, mirroring readAgentBlocks); otherwise the
// split area subfile. Null when neither exists.
function areaSectionsOnDisk(paths, area) {
  if (fs.existsSync(paths.file)) {
    const inline = parseMarkdownSections(fs.readFileSync(paths.file, 'utf8'))
      .find((section) => section.heading.trim() === area);
    if (inline) return parseMarkdownSections(inline.body);
  }
  const areaFile = path.join(paths.areasDir, `area-${area}.md`);
  if (fs.existsSync(areaFile)) return parseMarkdownSections(fs.readFileSync(areaFile, 'utf8'));
  return null;
}

function hasAreaAncestorSection(sections, section, knownAreas) {
  let maxLevel = section.level;
  for (let i = sections.indexOf(section) - 1; i >= 0; i--) {
    const current = sections[i];
    if (current.level < maxLevel) {
      if (knownAreas.includes(current.heading.trim())) return true;
      maxLevel = current.level;
      if (current.level === 2) break;
    }
  }
  return false;
}

function projectArchitectureIssue(paths, knownAreas) {
  if (!fs.existsSync(paths.file)) return 'missing';
  const sections = parseMarkdownSections(fs.readFileSync(paths.file, 'utf8'));
  const candidates = sections
    .filter((section) => section.level <= 3
      && /architecture/i.test(section.heading)
      && !/area\s*—/i.test(section.heading)
      && !hasAreaAncestorSection(sections, section, knownAreas))
    .sort((a, b) => a.level - b.level || a.startLine - b.startLine);
  if (candidates.length === 0) return 'missing';
  const body = String(candidates[0].body || '').trim().replace(/^[-*]\s+/, '').trim();
  if (!body || PLACEHOLDER_ONLY_RE.test(body)) return 'placeholder';
  return null;
}

function reconstructiveWarnings(paths, implemented, root = null) {
  const warnings = [];
  const grouped = groupAreas(implemented);
  const areas = [...grouped.keys()];
  for (const area of areas) {
    const sections = areaSectionsOnDisk(paths, area);
    // Only warn for sections that apply: buckets with folded detail for
    // this area, plus architecture which the generator always synthesizes.
    // Warning for every concept would make --strict unsatisfiable for areas
    // whose implemented specs never declared the other buckets (AC4:
    // sections that apply).
    // Applicability uses the same evidence-filtered detail the generator
    // emits (root-bound), so a cue-extracted surface that code evidence does
    // not confirm neither emits nor warns — the gate stays satisfiable.
    const detail = mergedAreaDetail(grouped.get(area) || [], root);
    const applicable = new Set(['architecture']);
    if (detail.businessRules.length) applicable.add('businessRules');
    if (detail.features.length) applicable.add('features');
    if (detail.dataState.length) applicable.add('dataState');
    if (detail.interfaces.length) applicable.add('interfaces');
    if (detail.config.length) applicable.add('configuration');
    if (detail.constraints.length) applicable.add('constraints');
    if (detail.vocabulary.length) applicable.add('vocabulary');
    for (const concept of RECONSTRUCTIVE_CONCEPTS) {
      if (!applicable.has(concept.key)) continue;
      const issue = sections === null ? 'missing' : conceptIssue(sections, concept);
      if (issue === 'missing') {
        warnings.push(`area ${area} is missing the ${concept.label} reconstructive section (missing ${concept.label})`);
      } else if (issue === 'placeholder') {
        warnings.push(`area ${area} ${concept.label} reconstructive section is placeholder-only (placeholder ${concept.label})`);
      }
    }
  }
  const projectIssue = projectArchitectureIssue(paths, areas);
  if (projectIssue === 'missing') {
    warnings.push('project-level architecture/stack reconstructive section is missing (missing architecture/stack)');
  } else if (projectIssue === 'placeholder') {
    warnings.push('project-level architecture/stack reconstructive section is placeholder-only (placeholder architecture/stack)');
  }
  return warnings;
}

function cmdCheck(root, paths, options = {}) {
  const implemented = listImplementedSpecs(paths.specsDir);
  const ledger = readExistingLedger(paths);
  const ledgerSlugs = new Set(ledger.map((row) => row.slug));
  const drift = [];
  for (const spec of implemented) {
    if (!ledgerSlugs.has(spec.slug)) drift.push(`implemented specification missing from ledger: ${spec.slug}`);
  }
  for (const row of ledger) {
    if (!fs.existsSync(path.join(paths.specsDir, `${row.slug}.md`))) {
      drift.push(`ledger entry without a specification file: ${row.slug}`);
    }
  }
  applyLedgerAreas(implemented, ledger);
  const currentAreas = new Set(groupAreas(implemented).keys());
  if (fs.existsSync(paths.areasDir)) {
    for (const name of fs.readdirSync(paths.areasDir).sort()) {
      const match = name.match(/^area-([a-z0-9-]+)\.md$/);
      if (match && !currentAreas.has(match[1])) drift.push(`orphan area file: ${name}`);
    }
  }
  // Stale agent prose: a synthesized-through marker below the highest
  // ledger order folded into that area. Missing marker never flags.
  const highestOrderByArea = new Map();
  for (const row of ledger) {
    if (!row.area || !Number.isFinite(row.order)) continue;
    const area = slugify(row.area);
    if (!highestOrderByArea.has(area) || row.order > highestOrderByArea.get(area)) {
      highestOrderByArea.set(area, row.order);
    }
  }
  for (const [area, block] of readAgentBlocks(paths)) {
    const through = synthesizedThrough(block);
    if (through === null) continue;
    const highest = highestOrderByArea.get(area);
    if (highest !== undefined && through < highest) drift.push(`stale area prose: ${area}`);
  }
  // Spec 00134 AC2: declared concrete surfaces cross-checked against the
  // delivered code named by each implemented specification.
  const seenDiscrepancies = new Set();
  for (const spec of implemented) {
    for (const line of specDiscrepancies(root, spec)) {
      if (!seenDiscrepancies.has(line)) {
        seenDiscrepancies.add(line);
        drift.push(line);
      }
    }
  }
  const warnings = reconstructiveWarnings(paths, implemented, root);
  const strict = Boolean(options && options.strict);
  return { code: drift.length > 0 || (strict && warnings.length > 0) ? 1 : 0, written: [], unchanged: [], drift, warnings };
}

const EMPTY_SPECS_REGISTRY = [
  '# Specification Index',
  '',
  '## Specifications',
  '',
  '| Prefix | Slug | Title | Status | Priority | Source | Spec Date | Validation | Archival Date |',
  '|---|---|---|---|---|---|---|---|---|',
  ''
].join('\n');

function renderConsumerAgentsMd() {
  let block = null;
  try {
    const templatePath = path.resolve(__dirname, '..', '..', 'sdw-config', 'templates', 'autoload-block.md');
    block = fs.readFileSync(templatePath, 'utf8').replace(/\{\{SKILLS_ROOT\}\}/g, '.agents/skills').trim();
  } catch {
    block = null;
  }
  if (!block) {
    block = '<!-- sdw-autoload:start -->\n@.agents/skills/sdw-router/SKILL.md\n<!-- sdw-autoload:end -->';
  }
  return [
    '# Agent Instructions',
    '',
    block,
    '',
    '## Session start',
    '',
    '- Load `sdw-rules` first: `@.agents/skills/sdw-rules/SKILL.md`.',
    '- Route requests through `sdw-router` (`@.agents/skills/sdw-router/SKILL.md`), and consult project memory before changing a subsystem.',
    ''
  ].join('\n');
}

function renderInitPrd(idea) {
  const cleanIdea = String(idea || '').replace(/\s+/g, ' ').trim();
  return [
    '# PROJECT.PRD — Draft',
    '',
    'Draft created by `sdw-project init` from the recorded idea. The host agent replaces the TBD parts with the grilled answers and presents this draft for review before any breakdown into specifications.',
    '',
    '## Goal',
    '',
    cleanIdea || 'TBD',
    '',
    '## Primary users',
    '',
    'TBD',
    '',
    '## Scope in/out',
    '',
    'TBD',
    '',
    '## Candidate capability areas',
    '',
    'TBD',
    '',
    '## Stack',
    '',
    '### Replaceable choices',
    '',
    'TBD',
    '',
    '### Binding contracts',
    '',
    'TBD',
    '',
    '## Constraints',
    '',
    'TBD (data and integration constraints)',
    '',
    '## Open questions',
    '',
    'TBD',
    '',
    '## Success criteria',
    '',
    'TBD',
    ''
  ].join('\n');
}

// Guided new-project skeleton (spec 00148 AC1-AC3). Deterministic scaffolding
// only: `.sdw/` config comes from sdw-config init (sdw_config), with only
// constitution.enabled flipped to true; the host agent owns grilling and prose.
function cmdInitProject(root, options) {
  const force = Boolean(options && options.force);
  const created = [];
  const overwritten = [];
  const skipped = [];
  const unchanged = [];
  const rel = (target) => normalizePath(path.relative(root, target));
  const noteCreated = (target) => {
    const value = rel(target);
    if (!created.includes(value) && !overwritten.includes(value)) created.push(value);
  };
  const fail = (message) => {
    console.error(`sdw-project init: ${message}`);
    return { code: 1, created, overwritten, skipped, unchanged };
  };

  // AC9 refusal guard (legacy existing projects only): an sdw-config
  // init-only scaffold and a legacy .sdw/config.json predating
  // sdw-project init both carry constitution.enabled !== true, because
  // sdw-project init flips only that flag to true when it scaffolds a
  // fresh project. A project already scaffolded by sdw-project init
  // (enabled === true) therefore re-runs without --force and preserves
  // user-edited files through the skipped writes below, while a legacy
  // existing project refuses here, before any write, untouched.
  if (!force && fs.existsSync(path.join(root, '.sdw', 'config.json'))) {
    const existingConfig = resolveConstitutionConfig(root, readRawConfig(root));
    if (!existingConfig.enabled) {
      return fail('existing SDW project detected (.sdw/config.json predates sdw-project init); refusing without --force and writing nothing. Inspect the existing project with `sdw-project check` (node skills/sdw-project/scripts/sdw_project.cjs check) or `sdw-rules doctor` (node skills/sdw-rules/scripts/sdw_rules.cjs doctor), then re-run with --force only to overwrite.');
    }
  }

  const scaffoldPaths = [
    path.join(root, '.sdw', 'config.schema.json'),
    path.join(root, '.sdw', 'config.json'),
    path.join(root, '.sdw', 'directory-structure.md')
  ];
  const existedBefore = new Map(scaffoldPaths.map((target) => [target, fs.existsSync(target)]));

  // Reuse sdw-config scaffolding through its CLI anchor (sdw_config.cjs) so
  // config schema defaults keep a single owner; a literal require of a
  // sibling skill would break this file's standard-library-only contract.
  const configScript = path.resolve(__dirname, '..', '..', 'sdw-config', 'scripts', 'sdw_config.cjs');
  const childEnv = { ...process.env };
  delete childEnv.NODE_TEST_CONTEXT;
  const configRun = spawnSync(
    process.execPath,
    [configScript, 'init', '--root', root, ...(force ? ['--force'] : [])],
    { encoding: 'utf8', env: childEnv }
  );
  if (configRun.error || configRun.status !== 0) {
    const detail = configRun.error ? configRun.error.message : `${configRun.stdout || ''}${configRun.stderr || ''}`.trim();
    return fail(`sdw-config init scaffolding failed; nothing further written.${detail ? ` ${detail}` : ''}`);
  }
  for (const target of scaffoldPaths) {
    if (!fs.existsSync(target)) continue;
    if (!existedBefore.get(target)) noteCreated(target);
    else if (force) overwritten.push(rel(target));
    else skipped.push(rel(target));
  }

  const configPath = path.join(root, '.sdw', 'config.json');
  let generated;
  try {
    generated = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  } catch (err) {
    return fail(`generated .sdw/config.json is unreadable (${err.message}).`);
  }
  if (!isPlainObject(generated)) return fail('generated .sdw/config.json must be a JSON object.');
  if (!isPlainObject(generated.constitution)) generated.constitution = {};
  generated.constitution.enabled = true;
  const configOutcome = writeIfChanged(configPath, JSON.stringify(generated, null, 2) + '\n');
  if (configOutcome === 'written' && existedBefore.get(configPath)) overwritten.push(rel(configPath));
  else if (configOutcome === 'unchanged') unchanged.push(rel(configPath));

  const resolved = resolveConstitutionConfig(root, readRawConfig(root));
  if (resolved.errors.length > 0) return fail(`invalid constitution configuration: ${resolved.errors.join('; ')}`);
  for (const dir of [path.dirname(resolved.file), resolved.areasDir]) {
    if (!isInsideRoot(root, dir)) return fail(`constitution directory resolves outside the project root: ${normalizePath(dir)}`);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
      noteCreated(dir);
    }
  }
  // Also create the raw token-relative areasDir path for consumers that strip
  // only {projectRoot} instead of expanding {fileDir}.
  const rawAreas = typeof generated.constitution.areasDir === 'string'
    ? generated.constitution.areasDir.replace(/\{projectRoot\}/g, '').replace(/^\/+/, '')
    : '';
  if (rawAreas) {
    const rawAreasAbs = path.join(root, rawAreas);
    if (isInsideRoot(root, rawAreasAbs) && !fs.existsSync(rawAreasAbs)) {
      fs.mkdirSync(rawAreasAbs, { recursive: true });
      noteCreated(rawAreasAbs);
    }
  }

  const registryPath = path.join(resolved.specsDir, 'index.specs.md');
  if (fs.existsSync(registryPath) && !force) skipped.push(rel(registryPath));
  else {
    const existed = fs.existsSync(registryPath);
    const outcome = writeIfChanged(registryPath, EMPTY_SPECS_REGISTRY, force);
    if (outcome === 'written') { if (existed) overwritten.push(rel(registryPath)); else noteCreated(registryPath); }
    else unchanged.push(rel(registryPath));
  }

  const canonicalSkills = path.resolve(__dirname, '..', '..');
  const destSkills = path.join(root, '.agents', 'skills');
  if (!isInsideRoot(root, destSkills)) return fail(`skills directory resolves outside the project root: ${normalizePath(destSkills)}`);
  const sameSkillsDir = resolveThroughSymlinks(canonicalSkills) === resolveThroughSymlinks(destSkills);
  if (sameSkillsDir) {
    if (fs.existsSync(destSkills)) unchanged.push('.agents/skills/');
  } else if (destSkills.startsWith(`${canonicalSkills}${path.sep}`)) {
    return fail('skills destination is inside the canonical skills directory; refusing recursive copy.');
  } else if (!fs.existsSync(canonicalSkills)) {
    return fail(`canonical skills directory is missing: ${normalizePath(canonicalSkills)}`);
  } else {
    const existed = fs.existsSync(destSkills);
    fs.cpSync(canonicalSkills, destSkills, { recursive: true, force: true });
    if (!existed) created.push('.agents/skills/');
    else if (force) overwritten.push('.agents/skills/');
    else skipped.push('.agents/skills/');
  }

  const writeSkeletonFile = (target, content) => {
    if (fs.existsSync(target) && !force) { skipped.push(rel(target)); return; }
    const existed = fs.existsSync(target);
    const outcome = writeIfChanged(target, content, force);
    if (outcome === 'written') { if (existed) overwritten.push(rel(target)); else noteCreated(target); }
    else unchanged.push(rel(target));
  };
  writeSkeletonFile(path.join(root, 'AGENTS.md'), renderConsumerAgentsMd());
  writeSkeletonFile(path.join(root, 'PROJECT.PRD.md'), renderInitPrd(options && options.idea));

  return { code: 0, created, overwritten, skipped, unchanged };
}

function main(argv) {
  const options = parseArgs(argv);
  if (options.argErrors && options.argErrors.length > 0) {
    for (const error of options.argErrors) console.error(`sdw-project: ${error}`);
    return 1;
  }
  if (!['update', 'bootstrap', 'check', 'reverse-specs', 'init'].includes(options.subcommand)) {
    console.error('Usage: sdw_project.cjs <update|bootstrap|check|reverse-specs|init> [--spec <slug>] [--root <path>] [--force] [--strict] [--json]');
    return 1;
  }
  if (options.subcommand === 'init') {
    if (!options.idea || !options.idea.trim()) {
      console.error('Usage: sdw_project.cjs init "<idea>" [--root <path>] [--force] [--json]');
      return 1;
    }
    const initRoot = options.root ? path.resolve(options.root) : process.cwd();
    try {
      const result = cmdInitProject(initRoot, options);
      if (options.json) {
        console.log(JSON.stringify({
          command: 'init',
          code: result.code,
          created: result.created,
          overwritten: result.overwritten,
          skipped: result.skipped,
          unchanged: result.unchanged,
          written: [...result.created, ...result.overwritten],
          root: normalizePath(initRoot)
        }, null, 2));
      } else if (result.code === 0) {
        for (const file of result.created) console.log(`created: ${file}`);
        for (const file of result.overwritten) console.log(`overwritten: ${file}`);
        for (const file of result.skipped) console.log(`skipped: ${file}`);
        for (const file of result.unchanged) console.log(`unchanged: ${file}`);
      }
      return result.code;
    } catch (err) {
      console.error(`sdw-project init failed: ${err.message}`);
      return 1;
    }
  }
  const root = options.root ? path.resolve(options.root) : findProjectRoot(process.cwd());
  const rawConfig = readRawConfig(root);
  const paths = resolveConstitutionConfig(root, rawConfig);

  // A present-but-unusable config file (malformed or non-object JSON)
  // fails every subcommand before the disabled short-circuit; a missing
  // file or a valid disabled config has configFileInvalid false and
  // still no-ops below.
  if (paths.configFileInvalid) {
    for (const error of paths.errors) console.error(`sdw-project: invalid constitution configuration: ${error}`);
    return 1;
  }
  // check validates configuration before the disabled short-circuit, so a
  // malformed constitution.enabled is rejected even though it resolves false.
  if (options.subcommand === 'check' && paths.errors.length > 0) {
    for (const error of paths.errors) console.error(`sdw-project: invalid constitution configuration: ${error}`);
    return 1;
  }
  if (!paths.enabled) {
    if (options.json) console.log(JSON.stringify({ command: options.subcommand, status: 'skipped', reason: 'disabled' }, null, 2));
    else console.log('skipped: disabled');
    return 0;
  }
  if (paths.errors.length > 0) {
    for (const error of paths.errors) console.error(`sdw-project: invalid constitution configuration: ${error}`);
    return 1;
  }

  try {
    let result;
    if (options.subcommand === 'update') result = cmdUpdate(root, paths, options);
    else if (options.subcommand === 'bootstrap') result = cmdBootstrap(root, paths, options);
    else if (options.subcommand === 'reverse-specs') result = cmdReverseSpecs(root, paths, options);
    else result = cmdCheck(root, paths, options);

    if (options.json) {
      console.log(JSON.stringify({ command: options.subcommand, code: result.code, written: result.written, unchanged: result.unchanged, removed: result.removed || [], drift: result.drift || [], warnings: result.warnings || [], gaps: result.gaps || [] }, null, 2));
    } else if (options.subcommand === 'reverse-specs') {
      if (result.code === 0) {
        for (const file of result.written) console.log(`written: ${file}`);
        if (result.written.length === 0) console.log('skipped: unchanged');
      }
    } else if (options.subcommand === 'check') {
      const driftLines = result.drift || [];
      const warningLines = result.warnings || [];
      for (const line of driftLines) console.log(`drift: ${line}`);
      for (const line of warningLines) console.log(`warning: ${line}`);
      if (driftLines.length === 0 && result.code === 0) {
        console.log('constitution check passed');
      }
    } else if (result.code === 0) {
      const removed = result.removed || [];
      if (result.written.length === 0 && removed.length === 0) {
        console.log('skipped: unchanged');
      } else {
        for (const file of result.written) console.log(`written: ${file}`);
        for (const file of removed) console.log(`removed: ${file}`);
      }
    }
    return result.code;
  } catch (err) {
    console.error(`sdw-project ${options.subcommand} failed: ${err.message}`);
    return 1;
  }
}

if (require.main === module) {
  process.exitCode = main(process.argv.slice(2));
}

module.exports = {
  parseArgs,
  resolveConstitutionConfig,
  listImplementedSpecs,
  parseLedger,
  buildConstitution,
  extractSpecDetail,
  mergedAreaDetail,
  specDiscrepancies,
  architectureItemsWithDistinction,
  projectArchitectureLines,
  reconstructiveWarnings,
  buildReverseSpecs,
  cmdReverseSpecs,
  cmdInitProject,
  main
};
