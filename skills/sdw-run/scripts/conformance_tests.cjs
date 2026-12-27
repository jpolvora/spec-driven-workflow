'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const CONFORMANCE_ROOT = 'tests/conformance';
const DEFAULT_CONFORMANCE_TEST_COMMAND = 'node --test {files}';
const DEFAULT_TEST_PATTERNS = ['tests/**', '**/*.test.*', '**/*.spec.*'];
const SLUG_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

function normalizeRel(value) {
  return String(value || '').replace(/\\/g, '/').replace(/^\.\//, '');
}

function isValidSpecSlug(specSlug) {
  return typeof specSlug === 'string'
    && SLUG_RE.test(specSlug)
    && !specSlug.includes('..')
    && specSlug !== '.'
    && specSlug !== '..';
}

function assertValidSpecSlug(specSlug) {
  if (!isValidSpecSlug(specSlug)) {
    throw new Error(`invalid spec slug "${String(specSlug || '')}": expected a single path segment under ${CONFORMANCE_ROOT}/`);
  }
  return specSlug;
}

function conformanceDir(specSlug) {
  assertValidSpecSlug(specSlug);
  return `${CONFORMANCE_ROOT}/${specSlug}`;
}

function normalizedConformancePath(value) {
  const raw = normalizeRel(value);
  if (!raw || path.posix.isAbsolute(raw) || /^[A-Za-z]:\//.test(raw)) return null;
  const normalized = path.posix.normalize(raw);
  if (normalized === '..' || normalized.startsWith('../')) return null;
  return normalized;
}

function isConformancePath(rel) {
  const normalized = normalizedConformancePath(rel);
  if (!normalized) return false;
  return normalized === CONFORMANCE_ROOT || normalized.startsWith(`${CONFORMANCE_ROOT}/`);
}

function globToRegExp(glob) {
  const pattern = normalizeRel(glob);
  let source = '^';
  for (let i = 0; i < pattern.length; i += 1) {
    const ch = pattern[i];
    if (ch === '*') {
      if (pattern[i + 1] === '*') {
        if (pattern[i + 2] === '/') {
          source += '(?:.*/)?';
          i += 2;
        } else {
          source += '.*';
          i += 1;
        }
      } else {
        source += '[^/]*';
      }
    } else if (ch === '?') {
      source += '[^/]';
    } else if ('.+^${}()|[]\\'.includes(ch)) {
      source += `\\${ch}`;
    } else {
      source += ch;
    }
  }
  return new RegExp(`${source}$`);
}

function matchesTestPatterns(rel, patterns) {
  const active = Array.isArray(patterns) && patterns.length > 0 ? patterns : DEFAULT_TEST_PATTERNS;
  return active.some((pattern) => globToRegExp(pattern).test(rel));
}

function isPathInsideDir(childAbs, dirAbs) {
  const rel = path.relative(dirAbs, childAbs);
  return rel === '' || (!rel.startsWith(`..${path.sep}`) && rel !== '..' && !path.isAbsolute(rel));
}

function discoverConformanceTests(root, specSlug, testPatterns) {
  assertValidSpecSlug(specSlug);
  const absRoot = path.resolve(String(root || process.cwd()));
  let rootStat;
  try {
    rootStat = fs.statSync(absRoot);
  } catch (e) {
    throw new Error(`conformance root is unreadable: ${absRoot}`);
  }
  if (!rootStat.isDirectory()) throw new Error(`conformance root is not a directory: ${absRoot}`);

  let realRoot;
  try {
    realRoot = fs.realpathSync(absRoot);
  } catch (e) {
    throw new Error(`conformance root is unreadable: ${absRoot}`);
  }

  const absConformanceRoot = path.join(absRoot, 'tests', 'conformance');
  let conformanceStat;
  try {
    conformanceStat = fs.lstatSync(absConformanceRoot);
  } catch (e) {
    return [];
  }
  let realConformanceRoot;
  try {
    realConformanceRoot = fs.realpathSync(absConformanceRoot);
  } catch (e) {
    if (conformanceStat.isSymbolicLink()) {
      throw new Error(`broken conformance symlink: ${CONFORMANCE_ROOT}: ${e.message}`);
    }
    return [];
  }
  if (!isPathInsideDir(realConformanceRoot, realRoot)) {
    throw new Error(`conformance symlink escapes ${CONFORMANCE_ROOT}/: ${CONFORMANCE_ROOT} -> ${realConformanceRoot}`);
  }

  const relDir = conformanceDir(specSlug);
  const absDir = path.join(absRoot, 'tests', 'conformance', specSlug);
  let dirStat;
  try {
    dirStat = fs.lstatSync(absDir);
  } catch (e) {
    return [];
  }
  let realDir;
  try {
    realDir = fs.realpathSync(absDir);
  } catch (e) {
    if (dirStat.isSymbolicLink()) {
      throw new Error(`broken conformance symlink: ${relDir}: ${e.message}`);
    }
    return [];
  }
  if (!isPathInsideDir(realDir, realRoot) || !isPathInsideDir(realDir, realConformanceRoot)) {
    throw new Error(`conformance symlink escapes ${CONFORMANCE_ROOT}/: ${relDir} -> ${realDir}`);
  }
  let followedDirStat;
  try {
    followedDirStat = fs.statSync(absDir);
  } catch (e) {
    if (dirStat.isSymbolicLink()) {
      throw new Error(`broken conformance symlink: ${relDir}: ${e.message}`);
    }
    return [];
  }
  if (!followedDirStat.isDirectory()) return [];

  const out = [];
  const stack = [''];
  while (stack.length > 0) {
    const relSub = stack.pop();
    const absSub = relSub ? path.join(absDir, relSub) : absDir;
    let entries;
    try {
      entries = fs.readdirSync(absSub, { withFileTypes: true });
    } catch (e) {
      continue;
    }
    entries.sort((a, b) => String(a.name).localeCompare(String(b.name)));
    for (const entry of entries) {
      const childRelSub = relSub ? `${relSub}/${entry.name}` : entry.name;
      const childAbs = path.join(absDir, childRelSub);
      if (entry.isDirectory()) {
        stack.push(childRelSub);
      } else if (entry.isFile() || entry.isSymbolicLink()) {
        let realChild;
        try {
          realChild = fs.realpathSync(childAbs);
        } catch (e) {
          if (entry.isSymbolicLink()) {
            throw new Error(`broken conformance symlink: ${relDir}/${childRelSub}: ${e.message}`);
          }
          continue;
        }
        if (!isPathInsideDir(realChild, realDir)) {
          if (entry.isSymbolicLink()) {
            throw new Error(`conformance symlink escapes ${relDir}/: ${relDir}/${childRelSub} -> ${realChild}`);
          }
          continue;
        }
        const rel = `${relDir}/${childRelSub}`.split(path.sep).join('/');
        if (matchesTestPatterns(rel, testPatterns)) out.push(rel);
      }
    }
  }
  return out.sort();
}

function quotePath(value) {
  const str = String(value);
  if (process.platform === 'win32') {
    if (/["\r\n]/.test(str)) throw new Error(`Unsafe path for command substitution: ${str}`);
    return `"${str}"`;
  }
  return `'${str.replace(/'/g, "'\\''")}'`;
}

function resolveConformanceCommand(verification, files) {
  const list = Array.isArray(files) ? files : [];
  let template = null;
  if (typeof verification === 'string') {
    template = verification;
  } else if (verification && typeof verification === 'object' && 'conformanceTestCommand' in verification) {
    template = verification.conformanceTestCommand;
  }
  if (template === null || template === undefined) template = DEFAULT_CONFORMANCE_TEST_COMMAND;
  if (typeof template !== 'string') {
    throw new Error('verification.conformanceTestCommand must be a string or null.');
  }
  if (!template.trim()) template = DEFAULT_CONFORMANCE_TEST_COMMAND;
  if (!template.includes('{files}')) return template;
  const substituted = list.map((file) => quotePath(file)).join(' ');
  return template.replace(/\{files\}/g, substituted);
}

function loadConfiguredTemplate(root) {
  const configPath = path.join(root, '.sdw', 'config.json');
  if (!fs.existsSync(configPath)) return {};
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  } catch (e) {
    throw new Error(`unreadable config: ${configPath}`);
  }
  const verification = parsed && typeof parsed === 'object' ? parsed.verification : null;
  if (!verification || typeof verification !== 'object') return {};
  if ('conformanceTestCommand' in verification
    && verification.conformanceTestCommand !== null
    && verification.conformanceTestCommand !== undefined
    && typeof verification.conformanceTestCommand !== 'string') {
    throw new Error('verification.conformanceTestCommand must be a string or null.');
  }
  return verification;
}

function inventoryConformanceCandidates(root) {
  const absRoot = path.resolve(String(root || process.cwd()));
  const testsDir = path.join(absRoot, 'tests');
  const candidates = [];
  let entries;
  try {
    entries = fs.readdirSync(testsDir, { withFileTypes: true });
  } catch (e) {
    return candidates;
  }
  entries.sort((a, b) => String(a.name).localeCompare(String(b.name)));
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const rel = `tests/${entry.name}`;
    if (!matchesTestPatterns(rel, DEFAULT_TEST_PATTERNS)) continue;
    let reason = null;
    if (/(^|_)(\d{3,5})(_|-|$)/.test(entry.name) || /^\d/.test(entry.name)) {
      reason = 'spec-numbered-name';
    } else {
      let content = '';
      try {
        content = fs.readFileSync(path.join(testsDir, entry.name), 'utf8').slice(0, 8192);
      } catch (e) {}
      if (/\b(?:spec|Spec|SPEC)[-_ ]?\d{3,5}\b/.test(content) || /\bsdw[-_]\d{3,5}\b/.test(content)) {
        reason = 'explicit-spec-reference';
      }
    }
    if (reason) candidates.push({ file: rel, reason });
  }
  return candidates.sort((a, b) => a.file.localeCompare(b.file));
}

function cleanEnv() {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  return env;
}

function parseArgs(argv) {
  const parsed = { command: argv[0] || null, spec: null, root: null };
  for (let i = 1; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--spec') {
      parsed.spec = argv[i + 1] || null;
      i += 1;
    } else if (arg.startsWith('--spec=')) {
      parsed.spec = arg.slice('--spec='.length) || null;
    } else if (arg === '--root') {
      parsed.root = argv[i + 1] || null;
      i += 1;
    } else if (arg.startsWith('--root=')) {
      parsed.root = arg.slice('--root='.length) || null;
    } else if (arg === '--cwd') {
      parsed.root = argv[i + 1] || null;
      i += 1;
    }
  }
  return parsed;
}

function runCli(argv) {
  const { command, spec, root: rootArg } = parseArgs(Array.isArray(argv) ? argv : []);
  const root = path.resolve(String(rootArg || process.cwd()));

  if (command === 'inventory') {
    try {
      const candidates = inventoryConformanceCandidates(root);
      process.stdout.write(`${JSON.stringify({ candidates }, null, 2)}\n`);
      return 0;
    } catch (e) {
      process.stderr.write(`${e.message}\n`);
      return 2;
    }
  }

  if (command !== 'run' && command !== 'check') {
    process.stderr.write('usage: conformance_tests.cjs <run|check|inventory> [--spec <slug>] [--root <dir>]\n');
    return 2;
  }

  if (!isValidSpecSlug(spec)) {
    process.stderr.write(`invalid or missing --spec slug: ${String(spec || '')}\n`);
    return 2;
  }

  let files;
  try {
    files = discoverConformanceTests(root, spec);
  } catch (e) {
    process.stderr.write(`${e.message}\n`);
    return 2;
  }

  if (command === 'check') {
    process.stdout.write(`${JSON.stringify({ spec, files, undisposed: files.length }, null, 2)}\n`);
    return files.length > 0 ? 1 : 0;
  }

  if (files.length === 0) {
    process.stdout.write(`${JSON.stringify({ spec, files, status: 'skipped', reason: 'no-conformance-tests' }, null, 2)}\n`);
    return 0;
  }

  let resolvedCommand;
  try {
    const verification = loadConfiguredTemplate(root);
    resolvedCommand = resolveConformanceCommand(verification, files);
  } catch (e) {
    process.stderr.write(`${e.message}\n`);
    return 2;
  }

  const proc = spawnSync(resolvedCommand, {
    cwd: root,
    env: cleanEnv(),
    shell: true,
    stdio: 'inherit'
  });
  if (proc.error) {
    process.stderr.write(`${proc.error.message}\n`);
    return 2;
  }
  if (typeof proc.status !== 'number') return 2;
  return proc.status === 0 ? 0 : 1;
}

if (require.main === module) {
  process.exit(runCli(process.argv.slice(2)));
}

module.exports = {
  CONFORMANCE_ROOT,
  DEFAULT_CONFORMANCE_TEST_COMMAND,
  DEFAULT_TEST_PATTERNS,
  conformanceDir,
  isConformancePath,
  isValidSpecSlug,
  discoverConformanceTests,
  resolveConformanceCommand,
  inventoryConformanceCandidates,
  runCli
};
