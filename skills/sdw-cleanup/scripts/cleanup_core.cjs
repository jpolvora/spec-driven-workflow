'use strict';

// Shared read-only cleanup scan core (00531 task 1: AC1-AC4).
// Classification evidence producers are only: git status porcelain,
// git worktree list porcelain, the specification registry
// (index.specs.md), run state files (*.state.json) and batch manifests
// under the resolved stateDir, and sandbox subtree inventory.
// Filesystem timestamps are never consulted. This module writes
// nothing; mutating flows belong to later plan-gated tasks.

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const CATEGORIES = new Set(['needs-commit', 'disposable', 'keep', 'warn']);
const CLEAR_RUN_STATUSES = new Set([
  'completed', 'completed_with_errors', 'succeeded', 'success', 'done', 'skipped'
]);
// Top-level state artifact suffixes (after "<slug>.") that match a known
// disposable pattern. Anything else falls back to keep/warn.
const KNOWN_STATE_SUFFIX = /^(gate-record\.json|evidence\.json|state\.json|summary\.json|prompt\.md)$/;

function toPosix(value) {
  return String(value || '').replace(/\\/g, '/');
}

function normalizeRel(value) {
  return toPosix(value || '').replace(/^\.\//, '');
}

function gitEnv() {
  const env = { ...process.env };
  for (const key of ['NODE_TEST_CONTEXT', 'GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE']) {
    delete env[key];
  }
  env.GIT_OPTIONAL_LOCKS = '0';
  return env;
}

function runGit(root, args) {
  const res = spawnSync('git', ['-C', root, ...args], {
    encoding: 'utf8',
    env: gitEnv(),
    maxBuffer: 10 * 1024 * 1024
  });
  return {
    ok: res.status === 0,
    status: res.status,
    stdout: res.stdout || '',
    stderr: res.stderr || ''
  };
}

function isInside(parentAbs, candidateAbs) {
  const rel = path.relative(parentAbs, candidateAbs);
  return rel === '' || (!rel.startsWith(`..${path.sep}`) && rel !== '..' && !path.isAbsolute(rel));
}

function relPosix(rootAbs, absPath) {
  return normalizeRel(path.relative(rootAbs, absPath));
}

// Resolve {projectRoot}/{specsDir}/{stateDir}/{sandboxDir} tokens through
// the existing config rules, defaulting to the .sdw template layout.
function resolveProjectDirs(rootAbs) {
  const configFile = path.join(rootAbs, '.sdw', 'config.json');
  let raw = {};
  if (fs.existsSync(configFile)) {
    try {
      raw = JSON.parse(fs.readFileSync(configFile, 'utf8')) || {};
    } catch (err) {
      throw new Error(`invalid .sdw/config.json: ${err.message}`);
    }
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new Error('invalid .sdw/config.json: expected a JSON object');
    }
  }
  const known = { projectRoot: toPosix(rootAbs) };
  const resolveOne = (key, fallback) => {
    let expanded = typeof raw[key] === 'string' && raw[key].trim() ? raw[key].trim() : fallback;
    for (let i = 0; i < 5; i += 1) {
      const next = expanded.replace(/\{(projectRoot|specsDir|stateDir|sandboxDir)\}/g,
        (match, token) => (known[token] ? known[token] : match));
      if (next === expanded) break;
      expanded = next;
    }
    const abs = path.resolve(expanded);
    known[key] = toPosix(abs);
    return abs;
  };
  const specsDir = resolveOne('specsDir', '{projectRoot}/.sdw/specs');
  const stateDir = resolveOne('stateDir', '{projectRoot}/.sdw/state');
  const sandboxDir = resolveOne('sandboxDir', '{projectRoot}/.sdw/sandbox');
  for (const [key, abs] of [['specsDir', specsDir], ['stateDir', stateDir]]) {
    if (!isInside(rootAbs, abs)) {
      throw new Error(`${key} resolves outside the project root (confinement): ${toPosix(abs)} is outside ${toPosix(rootAbs)}`);
    }
  }
  const worktreesRoot = path.join(path.dirname(stateDir), 'worktrees');
  return { root: rootAbs, specsDir, stateDir, sandboxDir, worktreesRoot };
}

// Parse the specification registry by header name, mirroring
// spec_index.readIndex (escaped pipes inside cells are honored).
function parseRegistry(specsDir) {
  const statuses = new Map();
  const indexFile = path.join(specsDir, 'index.specs.md');
  if (!fs.existsSync(indexFile)) return statuses;
  const lines = fs.readFileSync(indexFile, 'utf8').split(/\r?\n/);
  let columns = null;
  let inTable = false;
  for (const line of lines) {
    const trimmed = line.trim();
    if (!inTable) {
      if (trimmed.startsWith('|') && /prefix/i.test(trimmed) && /slug/i.test(trimmed)) {
        columns = trimmed.split('|').slice(1, -1).map((c) => c.trim().toLowerCase());
        inTable = true;
      }
      continue;
    }
    if (!trimmed.startsWith('|')) {
      if (trimmed) inTable = false;
      continue;
    }
    if (/^\|[\s:-]+\|$/.test(trimmed) || trimmed.includes('---')) continue;
    const cells = [];
    let current = '';
    for (let i = 1; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '\\' && line[i + 1] === '|') { current += '|'; i += 1; continue; }
      if (ch === '|') { cells.push(current.trim()); current = ''; continue; }
      current += ch;
    }
    const pick = (name) => {
      const at = columns ? columns.indexOf(name) : -1;
      return at >= 0 ? (cells[at] || '') : '';
    };
    const slug = pick('slug');
    if (slug) statuses.set(slug, (pick('status') || 'pending').toLowerCase());
  }
  return statuses;
}

function walkJsonFiles(dirAbs, skipDirNames) {
  const out = [];
  if (!dirAbs || !fs.existsSync(dirAbs)) return out;
  const stack = [dirAbs];
  while (stack.length > 0) {
    const dir = stack.pop();
    let names;
    try { names = fs.readdirSync(dir); } catch (_) { continue; }
    for (const name of names) {
      const abs = path.join(dir, name);
      let st;
      try { st = fs.lstatSync(abs); } catch (_) { continue; }
      if (st.isSymbolicLink()) continue;
      if (st.isDirectory()) {
        if (!skipDirNames.has(name)) stack.push(abs);
      } else if (st.isFile()) {
        out.push(abs);
      }
    }
  }
  return out;
}

// Collect non-terminal run references from *.state.json run files and
// top-level batch-*.json manifests under stateDir. Only canonical run
// state files block; gate records and evidence JSON never do.
function collectRunEvidence(dirs) {
  const blockingSlugs = new Set();
  const blockingRunIds = new Set();
  const runStateByRel = new Map();
  const files = walkJsonFiles(dirs.stateDir, new Set(['cleanup-plans']));
  for (const abs of files) {
    const relState = relPosix(dirs.stateDir, abs);
    const base = path.basename(abs);
    const isRunState = base.endsWith('.state.json');
    const isBatchManifest = !relState.includes('/') && /^batch-.*\.json$/i.test(base);
    if (!isRunState && !isBatchManifest) continue;
    let parsed = null;
    try { parsed = JSON.parse(fs.readFileSync(abs, 'utf8')); } catch (_) { parsed = null; }
    if (isRunState) runStateByRel.set(relState, parsed);
    if (!parsed || typeof parsed !== 'object') continue;
    const status = typeof parsed.status === 'string' ? parsed.status.toLowerCase() : '';
    if (!status || CLEAR_RUN_STATUSES.has(status)) continue;
    if (isRunState) {
      const slug = parsed.specSlug || parsed.slug || null;
      if (slug) blockingSlugs.add(String(slug));
      if (parsed.runId) blockingRunIds.add(String(parsed.runId));
    } else if (Array.isArray(parsed.items)) {
      for (const item of parsed.items) {
        if (!item || typeof item !== 'object') continue;
        const slug = item.slug || item.specSlug || null;
        if (slug) blockingSlugs.add(String(slug));
        if (item.runId) blockingRunIds.add(String(item.runId));
      }
      if (parsed.batchId) blockingRunIds.add(String(parsed.batchId));
    }
  }
  return { blockingSlugs, blockingRunIds, runStateByRel };
}

function parseGitStatus(rootAbs) {
  const res = runGit(rootAbs, ['status', '--porcelain=v1', '-z', '--untracked-files=all']);
  if (!res.ok) throw new Error(`git status failed for ${rootAbs}: ${res.stderr.trim()}`);
  const tokens = res.stdout.split('\0').filter((t) => t.length > 0);
  const entries = [];
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (token.length < 3) continue;
    const code = token.slice(0, 2);
    let origPath = null;
    if (code[0] === 'R' || code[0] === 'C') {
      origPath = tokens[i + 1] ? normalizeRel(tokens[i + 1]) : null;
      i += 1;
    }
    entries.push({ code, path: normalizeRel(token.slice(3)), origPath });
  }
  return entries;
}

function parseWorktreeList(rootAbs) {
  const res = runGit(rootAbs, ['worktree', 'list', '--porcelain']);
  if (!res.ok) return [];
  const worktrees = [];
  let current = null;
  for (const line of res.stdout.split(/\r?\n/)) {
    if (line.startsWith('worktree ')) {
      current = { path: line.slice('worktree '.length), prunable: false, bare: false, locked: false, branch: null };
      worktrees.push(current);
    } else if (current && line.startsWith('prunable ')) {
      current.prunable = true;
    } else if (current && line === 'bare') {
      current.bare = true;
    } else if (current && line.startsWith('locked')) {
      current.locked = true;
    } else if (current && line.startsWith('branch ')) {
      current.branch = line.slice('branch '.length);
    }
  }
  return worktrees;
}

function escapesRoot(rootAbs, rootReal, absPath) {
  let rp;
  try {
    rp = fs.realpathSync(absPath);
  } catch (_) {
    return false;
  }
  return !isInside(rootReal, rp);
}

function makeEntry(p, category, reason, evidence, action) {
  return { path: p, category, reason, evidence, action, proposedAction: action };
}

function slugFromSandboxSegment(segment, registry) {
  const slugs = [...registry.keys()].sort((a, b) => b.length - a.length);
  for (const slug of slugs) {
    if (segment === slug || segment.endsWith(`-${slug}`)) return slug;
  }
  return null;
}

function classifyStatePath(relState, relPath, ctx) {
  const segments = relState.split('/');
  let slug = null;
  const parsedRun = ctx.runStateByRel.get(relState) || null;
  if (ctx.registry.has(segments[0])) {
    slug = segments[0];
  } else if (segments.length === 1) {
    const file = segments[0];
    if (parsedRun && typeof parsedRun.specSlug === 'string' && ctx.registry.has(parsedRun.specSlug)) {
      slug = parsedRun.specSlug;
    } else {
      const slugs = [...ctx.registry.keys()].sort((a, b) => b.length - a.length);
      for (const cand of slugs) {
        if (file.startsWith(`${cand}.`) && KNOWN_STATE_SUFFIX.test(file.slice(cand.length + 1))) {
          slug = cand;
          break;
        }
      }
    }
    if (!slug) {
      if ((parsedRun && parsedRun.specSlug)
        || /^.+\.(gate-record\.json|evidence\.json|state\.json|prompt\.md)$/.test(file)) {
        return makeEntry(relPath, 'keep',
          'specification is not present in the registry; unknown legacy shapes fall back to keep',
          'git status porcelain untracked entry; specification registry index.specs.md has no row for this artifact',
          'keep in place; no action proposed');
      }
      return makeEntry(relPath, 'warn',
        'unknown state artifact shape matches no known disposable pattern',
        'git status porcelain untracked entry under stateDir; no registry or run state evidence names a disposable pattern',
        'review manually; no deletion proposed');
    }
  } else {
    return makeEntry(relPath, 'warn',
      'state artifact matches no known disposable pattern',
      'git status porcelain untracked entry under stateDir; no registry or run state evidence names a disposable pattern',
      'review manually; no deletion proposed');
  }
  const status = ctx.registry.get(slug) || '';
  const blocked = ctx.blockingSlugs.has(slug)
    || (segments.length > 1 && ctx.blockingRunIds.has(segments[1]))
    || (parsedRun && parsedRun.runId && ctx.blockingRunIds.has(String(parsedRun.runId)));
  if ((status === 'completed' || status === 'archived') && !blocked) {
    return makeEntry(relPath, 'disposable',
      `state artifact belongs to ${status} specification ${slug} with no non-terminal run state reference`,
      `git status porcelain untracked entry; specification registry index.specs.md status=${status} for ${slug}; run state files show no non-terminal run state referencing ${slug}`,
      'delete after confirmed cleanup plan');
  }
  if (blocked) {
    return makeEntry(relPath, 'keep',
      `non-terminal run state still references ${slug}`,
      `git status porcelain untracked entry; run state file under stateDir references ${slug} with a non-terminal status; specification registry index.specs.md status=${status}`,
      'keep in place; no action proposed');
  }
  return makeEntry(relPath, 'keep',
    `registry status ${status || 'missing'} is not completed or archived`,
    `git status porcelain untracked entry; specification registry index.specs.md status=${status || 'missing'} for ${slug}`,
    'keep in place; no action proposed');
}

function classifySandboxPath(firstSegment, relPath, ctx) {
  const slug = slugFromSandboxSegment(firstSegment, ctx.registry);
  const blocked = (slug && ctx.blockingSlugs.has(slug)) || ctx.blockingRunIds.has(firstSegment);
  if (slug && !blocked && (ctx.registry.get(slug) === 'completed' || ctx.registry.get(slug) === 'archived')) {
    return makeEntry(relPath, 'disposable',
      `sandbox subtree belongs to ${ctx.registry.get(slug)} specification ${slug} with no non-terminal run state reference`,
      `git status porcelain sandbox subtree inventory; specification registry index.specs.md status=${ctx.registry.get(slug)} for ${slug}; run state files show no non-terminal run state referencing ${slug}`,
      'delete after confirmed cleanup plan');
  }
  return makeEntry(relPath, 'keep',
    slug ? `sandbox subtree is not disposable (registry status ${ctx.registry.get(slug)})` : 'sandbox subtree matches no completed specification in the registry',
    'git status porcelain sandbox subtree inventory; specification registry index.specs.md and run state files give no disposable evidence',
    'keep in place; no action proposed');
}

function classifyEntry(entry, ctx) {
  const relPath = normalizeRel(entry.path);
  const code = entry.code || '??';
  const absPath = path.join(ctx.root, relPath);
  if (code === '??' && escapesRoot(ctx.root, ctx.rootReal, absPath)) {
    return makeEntry(relPath, 'warn',
      'path resolves outside the project root through a symlink',
      'git status porcelain untracked entry; symlink realpath resolves outside the project root (confinement)',
      'review manually; no deletion proposed');
  }
  if (code !== '??') {
    return makeEntry(relPath, 'needs-commit',
      `tracked file has staged or unstaged modifications (git status XY=${code})`,
      `git status porcelain tracked entry XY=${code}`,
      'commit or stash the tracked changes before cleanup');
  }
  const relState = relPosix(ctx.stateDir, absPath);
  if (relState && !relState.startsWith('..')) {
    if (relState === 'cleanup-plans' || relState.startsWith('cleanup-plans/')) {
      return makeEntry(relPath, 'keep',
        'cleanup plan artifact under stateDir/cleanup-plans/',
        'git status porcelain untracked entry; cleanup plan artifacts are evidence records, never disposable in the same apply',
        'keep in place; no action proposed');
    }
    return classifyStatePath(relState, relPath, ctx);
  }
  const relSandbox = relPosix(ctx.sandboxDir, absPath);
  if (relSandbox && !relSandbox.startsWith('..')) {
    return classifySandboxPath(relSandbox.split('/')[0], relPath, ctx);
  }
  const relWt = relPosix(ctx.worktreesRoot, absPath);
  if (relWt && !relWt.startsWith('..')) {
    return makeEntry(relPath, 'keep',
      'path lies inside a worktree subtree inventory',
      'git status porcelain untracked entry; git worktree list porcelain inventories this worktree subtree',
      'keep in place; no action proposed');
  }
  return makeEntry(relPath, 'keep',
    'untracked path matches no known disposable pattern',
    'git status porcelain untracked entry; no specification registry or run state evidence names a disposable pattern',
    'keep in place; no action proposed');
}

function classifyWorktree(worktree, ctx) {
  const wtAbs = path.resolve(worktree.path);
  const inside = isInside(ctx.root, wtAbs);
  const displayPath = inside ? relPosix(ctx.root, wtAbs) : toPosix(wtAbs);
  const exists = fs.existsSync(wtAbs);
  if (worktree.prunable || !exists) {
    return makeEntry(displayPath, 'disposable',
      'git worktree entry is prunable or its path is missing',
      'git worktree list --porcelain reports this worktree prunable or missing',
      'delete after confirmed cleanup plan');
  }
  if (worktree.bare) {
    return makeEntry(displayPath, 'keep',
      'bare worktree repository',
      'git worktree list --porcelain lists a bare worktree',
      'keep in place; no action proposed');
  }
  const res = runGit(wtAbs, ['status', '--porcelain=v1', '-z', '--untracked-files=all']);
  if (!res.ok) {
    return makeEntry(displayPath, 'keep',
      'worktree status could not be read',
      'git worktree list --porcelain lists this worktree; git status porcelain inside it failed',
      'keep in place; no action proposed');
  }
  const tokens = res.stdout.split('\0').filter((t) => t.length > 0);
  const hasTracked = tokens.some((t) => t.length >= 2 && t.slice(0, 2) !== '??');
  if (hasTracked) {
    return makeEntry(displayPath, 'needs-commit',
      'worktree has tracked modifications',
      'git worktree list --porcelain lists this worktree; git status porcelain inside it reports tracked modifications',
      'commit or stash the tracked changes before cleanup');
  }
  return makeEntry(displayPath, 'keep',
    tokens.length > 0 ? 'worktree has only untracked entries and stays active' : 'active worktree',
    'git worktree list --porcelain lists this worktree; git status porcelain inside it reports no tracked modifications',
    'keep in place; no action proposed');
}

function scanProject(rootArg) {
  const rootAbs = path.resolve(rootArg || process.cwd());
  const probe = runGit(rootAbs, ['rev-parse', '--show-toplevel']);
  if (!probe.ok) {
    throw new Error(`${rootAbs} (${path.basename(rootAbs)}) is not a git repository: git rev-parse --show-toplevel failed`);
  }
  const dirs = resolveProjectDirs(rootAbs);
  const registry = parseRegistry(dirs.specsDir);
  const { blockingSlugs, blockingRunIds, runStateByRel } = collectRunEvidence(dirs);
  let rootReal = rootAbs;
  try { rootReal = fs.realpathSync(rootAbs); } catch (_) {}
  const ctx = {
    root: rootAbs,
    rootReal,
    stateDir: dirs.stateDir,
    sandboxDir: dirs.sandboxDir,
    worktreesRoot: dirs.worktreesRoot,
    registry,
    blockingSlugs,
    blockingRunIds,
    runStateByRel
  };
  const entries = parseGitStatus(rootAbs).map((raw) => classifyEntry(raw, ctx));

  const worktrees = [];
  for (const wt of parseWorktreeList(rootAbs)) {
    const wtAbs = path.resolve(wt.path);
    if (wtAbs === rootAbs) continue;
    let wtReal = wtAbs;
    try { wtReal = fs.realpathSync(wtAbs); } catch (_) {}
    if (wtReal === rootReal) continue;
    const row = classifyWorktree(wt, ctx);
    worktrees.push(row);
    if (!entries.some((e) => e.path === row.path)) entries.push(row);
  }

  const sandbox = [];
  if (fs.existsSync(dirs.sandboxDir) && isInside(rootAbs, dirs.sandboxDir)) {
    let names = [];
    try { names = fs.readdirSync(dirs.sandboxDir).sort(); } catch (_) { names = []; }
    for (const name of names) {
      const childAbs = path.join(dirs.sandboxDir, name);
      let st;
      try { st = fs.lstatSync(childAbs); } catch (_) { continue; }
      if (st.isSymbolicLink()) continue;
      const rowPath = relPosix(rootAbs, childAbs);
      const row = classifySandboxPath(name, rowPath, ctx);
      sandbox.push(row);
      const covered = entries.some((e) => e.path === rowPath || e.path.startsWith(`${rowPath}/`));
      if (!covered) entries.push(row);
    }
  }

  const byPath = (a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
  entries.sort(byPath);
  worktrees.sort(byPath);
  sandbox.sort(byPath);
  const counts = {};
  for (const e of entries) counts[e.category] = (counts[e.category] || 0) + 1;
  return {
    root: toPosix(rootAbs),
    stateDirRel: relPosix(rootAbs, dirs.stateDir),
    entries,
    sandbox,
    worktrees,
    disposablePaths: entries.filter((e) => e.category === 'disposable').map((e) => e.path),
    counts
  };
}

module.exports = {
  CATEGORIES,
  scanProject,
  classifyEntry,
  classifyWorktree,
  resolveProjectDirs,
  parseGitStatus,
  parseRegistry,
  isInside,
  normalizeRel
};
