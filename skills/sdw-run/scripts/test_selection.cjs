'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const DEFAULT_TEST_PATTERNS = ['tests/**', '**/*.test.*', '**/*.spec.*'];
const BROAD_FRACTION = 0.8;
const MAX_IMPORT_DEPTH = 8;
const MAX_FAN_IN = 64;
const SKIP_DIRS = new Set(['.git', 'node_modules', '.sdw', 'coverage', 'dist', 'build', '.next', 'vendor']);
const SOURCE_EXTENSIONS = new Set(['.js', '.cjs', '.mjs', '.jsx', '.ts', '.tsx', '.mts', '.cts']);
const RESOLVE_EXTENSIONS = ['', '.js', '.cjs', '.mjs', '.jsx', '.ts', '.tsx', '.mts', '.cts', '.json'];

const SHARED_BASENAMES = new Set([
  'package.json', 'package-lock.json', 'yarn.lock', 'pnpm-lock.yaml',
  'pnpm-workspace.yaml', 'bun.lockb', 'deno.lock', '.nvmrc'
]);

function normalizeRel(value) {
  return String(value || '')
    .replace(/\\/g, '/')
    .replace(/^\.\//, '')
    .replace(/\/{2,}/g, '/');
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

function resolvePatterns(options) {
  const candidates = [
    options && options.testPatterns,
    options && options.config && options.config.implementation && options.config.implementation.testPatterns,
    options && options.config && options.config.testPatterns
  ];
  for (const candidate of candidates) {
    if (Array.isArray(candidate) && candidate.length > 0 && candidate.every(p => typeof p === 'string')) {
      return candidate;
    }
  }
  return DEFAULT_TEST_PATTERNS;
}

function isTestFile(file, patterns) {
  const rel = normalizeRel(file);
  const active = Array.isArray(patterns) && patterns.length > 0 ? patterns : DEFAULT_TEST_PATTERNS;
  return active.some(pattern => globToRegExp(pattern).test(rel));
}

function isSharedInfrastructure(file) {
  const rel = normalizeRel(file);
  const base = rel.split('/').pop() || rel;
  if (SHARED_BASENAMES.has(base)) return true;
  if (rel === '.sdw/config.json' || rel === '.sdw/config.schema.json') return true;
  if (rel.startsWith('.github/workflows/')) return true;
  if (/^tsconfig(\..*)?\.json$/.test(base)) return true;
  if (/^\.(eslintrc|prettierrc|babelrc|stylelintrc)(\..*)?$/.test(base)) return true;
  if (/(jest|vitest|ava|mocha|playwright|cypress|karma|babel|webpack|vite|rollup|esbuild|turbo|nx)[^/]*\.config\.(js|cjs|mjs|ts|json)$/.test(base)) return true;
  const segments = rel.split('/');
  const helperDir = segments.some(seg => ['helpers', 'helper', 'support', 'fixtures', '__fixtures__', '__helpers__', 'test-helpers', 'shared'].includes(seg));
  const inTestTree = segments.some(seg => ['tests', 'test', '__tests__', 'spec'].includes(seg));
  if (helperDir && inTestTree) return true;
  if (/(^|[^a-z])(helpers?|support|shared)([^a-z]|$)/.test(base) && inTestTree) return true;
  if (rel.startsWith('bin/')) return true;
  if (/(^|\/)(index|main|cli)\.(js|cjs|mjs|ts|tsx|mts|cts|jsx)$/.test(rel)) return true;
  return false;
}

function isScopedExcluded(rel) {
  const n = normalizeRel(rel);
  return n.startsWith('.sdw/state/') || n === '.sdw/state'
    || n.startsWith('.sdw/worktrees/') || n === '.sdw/worktrees'
    || n.startsWith('.sdw/sandbox/') || n === '.sdw/sandbox'
    || n.startsWith('.git/');
}

function walkFiles(root) {
  const out = [];
  const stack = [''];
  while (stack.length > 0) {
    const relDir = stack.pop();
    const absDir = relDir ? path.join(root, relDir) : root;
    let entries;
    try {
      entries = fs.readdirSync(absDir, { withFileTypes: true });
    } catch (e) {
      continue;
    }
    entries.sort((a, b) => String(a.name).localeCompare(String(b.name)));
    for (const entry of entries) {
      const rel = relDir ? `${relDir}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name) && !entry.name.startsWith('.')) stack.push(rel);
      } else if (entry.isFile()) {
        out.push(normalizeRel(rel));
      }
    }
  }
  return out.sort();
}

function discoverTestFiles(root, testPatterns) {
  const absRoot = path.resolve(String(root || process.cwd()));
  const patterns = Array.isArray(testPatterns) && testPatterns.length > 0 ? testPatterns : DEFAULT_TEST_PATTERNS;
  return walkFiles(absRoot).filter(file => isTestFile(file, patterns));
}

function runGit(root, args) {
  const proc = spawnSync('git', args, { cwd: root, encoding: 'utf8' });
  if (proc.error) throw proc.error;
  if (proc.status !== 0) {
    throw new Error(String(proc.stderr || '').trim() || `git ${args.join(' ')} failed (exit ${proc.status})`);
  }
  return String(proc.stdout || '');
}

function computeChangedFiles(root, opts) {
  const absRoot = path.resolve(String(root || process.cwd()));
  runGit(absRoot, ['rev-parse', '--git-dir']);
  const files = new Set();
  const status = runGit(absRoot, ['status', '--porcelain', '-z', '-uall']);
  const tokens = status.split('\0');
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (!token || token.length < 4) continue;
    const code = token.slice(0, 2);
    const rel = normalizeRel(token.slice(3).trim().replace(/^"(.*)"$/, '$1'));
    if (rel) files.add(rel);
    if ((code.includes('R') || code.includes('C')) && tokens[i + 1]) {
      const orig = normalizeRel(tokens[i + 1].trim().replace(/^"(.*)"$/, '$1'));
      if (orig) files.add(orig);
      i += 1;
    }
  }
  try {
    const diff = runGit(absRoot, ['diff', '--name-only', 'HEAD']);
    for (const line of diff.split(/\r?\n/)) {
      const rel = normalizeRel(line.trim());
      if (rel) files.add(rel);
    }
  } catch (e) {}
  const baseCommit = opts && typeof opts === 'object'
    ? (opts.baseCommit !== undefined ? opts.baseCommit : opts.base)
    : (typeof opts === 'string' ? opts : null);
  if (typeof baseCommit === 'string' && baseCommit.trim().length > 0) {
    try {
      const committed = runGit(absRoot, ['diff', '--name-only', `${baseCommit.trim()}..HEAD`]);
      for (const line of committed.split(/\r?\n/)) {
        const rel = normalizeRel(line.trim());
        if (rel) files.add(rel);
      }
    } catch (e) {}
  }
  return [...files].filter(file => !isScopedExcluded(file)).sort();
}

const SPECIFIER_RE = /(?:require\s*\(\s*|import\s*\(?\s*|export\s+[^'";]*?\sfrom\s+|from\s+)['"]([^'"]+)['"]/g;
const DYNAMIC_RE = /(?:require|import)\s*\(\s*(?!['"])/;

function parseSpecifiers(content) {
  const specs = [];
  SPECIFIER_RE.lastIndex = 0;
  let match;
  while ((match = SPECIFIER_RE.exec(content)) !== null) {
    if (match[1]) specs.push(match[1]);
  }
  return specs;
}

function resolveSpecifier(importerRel, spec, fileSet) {
  if (!spec.startsWith('.')) return null;
  const dir = path.posix.dirname(importerRel);
  let base = path.posix.normalize(path.posix.join(dir === '.' ? '' : dir, spec));
  base = normalizeRel(base);
  const candidates = [];
  for (const ext of RESOLVE_EXTENSIONS) candidates.push(`${base}${ext}`);
  for (const ext of RESOLVE_EXTENSIONS) {
    if (ext) candidates.push(`${base}/index${ext}`);
  }
  for (const candidate of candidates) {
    if (fileSet.has(candidate)) return candidate;
  }
  return base;
}

function buildReverseGraph(root, allFiles) {
  const fileSet = new Set(allFiles);
  const reverse = new Map();
  const addEdge = (target, importer) => {
    if (!reverse.has(target)) reverse.set(target, new Set());
    reverse.get(target).add(importer);
  };
  for (const rel of allFiles) {
    if (!SOURCE_EXTENSIONS.has(path.posix.extname(rel))) continue;
    let content;
    try {
      content = fs.readFileSync(path.join(root, rel), 'utf8');
    } catch (e) {
      continue;
    }
    for (const spec of parseSpecifiers(content)) {
      const target = resolveSpecifier(rel, spec, fileSet);
      if (target) addEdge(target, rel);
    }
  }
  return reverse;
}

function stemOf(file) {
  const base = normalizeRel(file).split('/').pop() || '';
  return base
    .replace(/\.(test|spec)\.[^.]+$/, '')
    .replace(/\.[^.]+$/, '');
}

function hasDynamicSpecifier(root, rel) {
  if (!SOURCE_EXTENSIONS.has(path.posix.extname(rel))) return false;
  try {
    return DYNAMIC_RE.test(fs.readFileSync(path.join(root, rel), 'utf8'));
  } catch (e) {
    return false;
  }
}

function fullResult(selected, total, fallbackReason) {
  return { selected, total, mode: 'full', fallbackReason };
}

function resolveTestScope(input) {
  const verification = input && input.verification && typeof input.verification === 'object'
    ? input.verification
    : (input && typeof input === 'object' ? input : {});
  if (verification.testScope === 'full') return 'full';
  if (verification.testScope === 'affected' || verification.testScope === undefined || verification.testScope === null) {
    return 'affected';
  }
  return 'full';
}

function selectAffectedTests(options) {
  let total = 0;
  try {
    const opts = options && typeof options === 'object' ? options : {};
    const root = path.resolve(String(opts.root || opts.cwd || process.cwd()));
    let stat;
    try {
      stat = fs.statSync(root);
    } catch (e) {
      return fullResult([], 0, 'selector-error');
    }
    if (!stat.isDirectory()) return fullResult([], 0, 'selector-error');

    const patterns = resolvePatterns(opts);
    const allFiles = walkFiles(root);
    const testFiles = allFiles.filter(file => isTestFile(file, patterns));
    total = testFiles.length;
    const testFileSet = new Set(testFiles);

    const changedInput = opts.changed !== undefined ? opts.changed : opts.changedFiles;
    const baseCommit = typeof opts.baseCommit === 'string' && opts.baseCommit.trim().length > 0
      ? opts.baseCommit.trim()
      : (typeof opts.base === 'string' && opts.base.trim().length > 0 ? opts.base.trim() : null);
    let changed;
    if (changedInput === null || changedInput === undefined) {
      try {
        changed = computeChangedFiles(root, baseCommit ? { baseCommit } : undefined);
      } catch (e) {
        return fullResult([], total, 'selector-error');
      }
    } else if (Array.isArray(changedInput) || changedInput instanceof Set) {
      changed = [...changedInput];
    } else {
      return fullResult([], total, 'selector-error');
    }
    changed = [...new Set(changed.map(value => {
      let rel = String(value || '').trim();
      if (path.isAbsolute(rel)) rel = path.relative(root, rel);
      return normalizeRel(rel);
    }).filter(Boolean))];
    if (baseCommit) {
      try {
        for (const f of computeChangedFiles(root, { baseCommit })) {
          if (!changed.includes(f)) changed.push(f);
        }
      } catch (e) {}
    }

    if (changed.length === 0) {
      return { selected: [], total, mode: 'affected', fallbackReason: null };
    }
    if (changed.some(file => isSharedInfrastructure(file))) {
      return fullResult([], total, 'shared-delta');
    }
    if (changed.some(file => hasDynamicSpecifier(root, file))) {
      return fullResult([], total, 'shared-delta');
    }

    const reverse = buildReverseGraph(root, allFiles);
    const reasons = new Map();
    const addReason = (file, reason, rank) => {
      if (!testFileSet.has(file)) return;
      const current = reasons.get(file);
      if (!current || rank < current.rank) reasons.set(file, { file, reason, rank });
    };

    for (const file of changed) {
      if (testFileSet.has(file)) addReason(file, 'changed-test-file', 0);
    }
    for (const file of changed) {
      if (isTestFile(file, patterns)) continue;
      const stem = stemOf(file);
      if (!stem) continue;
      for (const testFile of testFiles) {
        if (stemOf(testFile) === stem) addReason(testFile, `basename-match: ${file}`, 2);
      }
    }

    const maxDepth = Number.isInteger(opts.maxImportDepth) && opts.maxImportDepth >= 0
      ? opts.maxImportDepth
      : MAX_IMPORT_DEPTH;
    const visited = new Map();
    const queue = [];
    for (const file of changed) {
      visited.set(file, { depth: 0, chain: [file] });
      queue.push(file);
    }
    while (queue.length > 0) {
      const current = queue.shift();
      const info = visited.get(current);
      if (!info || info.depth >= maxDepth) continue;
      const importers = reverse.get(current);
      if (!importers) continue;
      if (importers.size > MAX_FAN_IN) return fullResult([], total, 'shared-delta');
      for (const importer of importers) {
        if (visited.has(importer)) continue;
        visited.set(importer, { depth: info.depth + 1, chain: [...info.chain, importer] });
        queue.push(importer);
      }
    }
    for (const testFile of testFiles) {
      const info = visited.get(testFile);
      if (!info || info.depth === 0) continue;
      if (info.depth === 1) {
        addReason(testFile, `direct-import: ${info.chain[0]}`, 1);
      } else {
        addReason(testFile, `transitive-import: ${info.chain.join(' -> ')}`, 3);
      }
    }

    const selected = [...reasons.values()]
      .sort((a, b) => a.file.localeCompare(b.file))
      .map(entry => ({ file: entry.file, reason: entry.reason }));

    if (selected.length === 0) {
      return fullResult([], total, 'empty-selection');
    }
    if (total > 0 && selected.length / total > BROAD_FRACTION) {
      return fullResult(selected, total, 'selection-too-broad');
    }
    return { selected, total, mode: 'affected', fallbackReason: null };
  } catch (e) {
    return fullResult([], total, 'selector-error');
  }
}

module.exports = {
  DEFAULT_TEST_PATTERNS,
  BROAD_FRACTION,
  MAX_IMPORT_DEPTH,
  MAX_FAN_IN,
  selectAffectedTests,
  discoverTestFiles,
  computeChangedFiles,
  getChangedFiles: computeChangedFiles,
  listChangedFiles: computeChangedFiles,
  isTestFile,
  isSharedInfrastructure,
  resolveTestScope
};
