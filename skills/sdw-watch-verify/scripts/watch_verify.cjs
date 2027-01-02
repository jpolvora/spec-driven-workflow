#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const USAGE = [
  'Usage: watch_verify.cjs [--help]',
  '       watch_verify.cjs guard <command...>',
  '       watch_verify.cjs record --json <state-json> [--root <path>]',
  '       watch_verify.cjs record --input <state-json-file> [--root <path>]',
  '',
  'watch_verify.cjs is the deterministic anchor for sdw-watch-verify --auto runs.',
  'recordWatchState writes .sdw/verify/<batchId>.json (probed, unprobed, probeResults, filedIssues).',
  'guard rejects mutating sdw-run / sdw-batch commands from a read-only watcher session.',
  'withIsolatedProbe extracts a commit into an isolated /tmp/sdw-verify-* directory and always cleans up.',
  '',
].join('\n');

function normalizePrId(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  const text = String(value).trim();
  if (/^[+-]?\d+$/.test(text)) {
    const num = Number(text);
    if (Number.isSafeInteger(num)) return num;
  }
  return text;
}

function assertValidPrId(value) {
  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value) || value <= 0) {
      throw new TypeError('mergedPrs entries must be positive integers or strings');
    }
    return;
  }
  const text = String(value).trim();
  if (/^[+-]?\d+$/.test(text)) {
    const num = Number(text);
    if (!Number.isSafeInteger(num) || num <= 0) {
      throw new TypeError('mergedPrs entries must be positive integers or strings');
    }
  } else if (/^[+-]?(?:\d+\.\d*|\.\d+)$/.test(text)) {
    throw new TypeError('mergedPrs entries must be positive integers or strings');
  }
}

function dedupePrs(values) {
  const seen = new Set();
  const out = [];
  for (const value of values || []) {
    if (value === null || value === undefined || (typeof value === 'string' && value.trim() === '') || (typeof value !== 'string' && !(typeof value === 'number' && Number.isFinite(value)))) {
      throw new TypeError('mergedPrs entries must be strings or numbers');
    }
    assertValidPrId(value);
    const id = normalizePrId(value);
    const key = String(id);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(id);
  }
  return out;
}

function dedupeStrings(values) {
  const seen = new Set();
  const out = [];
  for (const value of values || []) {
    if (typeof value !== 'string') throw new TypeError('filedIssues entries must be strings');
    const text = value.trim();
    if (!text) throw new TypeError('filedIssues entries must be strings');
    if (seen.has(text)) continue;
    seen.add(text);
    out.push(text);
  }
  return out;
}

function normalizeProbeResults(raw) {
  // Null-prototype map: assigning '__proto__' must create an own data
  // property, never invoke the Object.prototype setter and drop the entry.
  const out = Object.create(null);
  if (raw === undefined) return out;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new TypeError('probeResults must be an object');
  }
  for (const [key, value] of Object.entries(raw)) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new TypeError('probeResults values must be objects');
    }
    const outcome = [value.status, value.outcome].find((v) => typeof v === 'string' && v.trim() !== '');
    if (!outcome) {
      throw new TypeError('probeResults values must record an outcome');
    }
    const id = String(normalizePrId(key));
    if (Object.prototype.hasOwnProperty.call(out, id)) throw new TypeError(`probeResults duplicate PR id after normalization: ${id}`);
    out[id] = { ...value };
  }
  return out;
}

function assertArrayField(container, key) {
  if (container[key] !== undefined && !Array.isArray(container[key])) {
    throw new TypeError(`${key} must be an array`);
  }
}

function assertStringField(container, key) {
  const value = container[key];
  if (value !== undefined && value !== null && typeof value !== 'string') {
    throw new TypeError(`${key} must be a string`);
  }
}

function assertProbeResultsField(container) {
  if (container.probeResults === undefined) return;
  if (!container.probeResults || typeof container.probeResults !== 'object' || Array.isArray(container.probeResults)) {
    throw new TypeError('probeResults must be an object');
  }
}

function assertNotSymlink(target, label) {
  let stat;
  try {
    stat = fs.lstatSync(target);
  } catch (err) {
    if (err && err.code === 'ENOENT') return;
    throw err;
  }
  if (stat.isSymbolicLink()) {
    throw new Error(`recordWatchState refuses symlinked ${label}: ${target}`);
  }
}

function canonicalPath(target) {
  try {
    return fs.realpathSync(target);
  } catch (_) {
    return path.resolve(target);
  }
}

function sanitizeBatchId(raw) {
  if (typeof raw !== 'string' && typeof raw !== 'number') throw new Error('recordWatchState requires a string batchId');
  const batchId = String(raw || '').trim().replace(/[^A-Za-z0-9._-]/g, '-');
  if (!batchId || batchId === '.' || batchId === '..') {
    throw new Error('recordWatchState requires a non-empty batchId');
  }
  return batchId;
}

function readExistingState(statePath) {
  if (!fs.existsSync(statePath)) return {};
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(statePath, 'utf8'));
  } catch (err) {
    throw new Error(`Unable to parse existing watch state ${statePath}: ${err.message}`);
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(`Existing watch state ${statePath} must be a JSON object`);
  }
  return parsed;
}

function recordWatchState(input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new TypeError('recordWatchState requires an options object');
  }
  // Fail closed on degenerate shapes instead of silently dropping PRs.
  for (const k of ['mergedPrs', 'filedIssues']) assertArrayField(input, k);
  for (const k of ['mode', 'lastEvent']) assertStringField(input, k);
  assertProbeResultsField(input);
  const root = path.resolve(input.root || process.cwd());
  const batchId = sanitizeBatchId(input.batchId);
  const sdwDir = path.join(root, '.sdw');
  const verifyDir = path.join(sdwDir, 'verify');
  // A symlinked .sdw or .sdw/verify must never redirect state writes outside
  // the watched repository (specs 00418/00423 symlink fail-closed precedent).
  assertNotSymlink(sdwDir, '.sdw directory');
  assertNotSymlink(verifyDir, '.sdw/verify directory');
  fs.mkdirSync(verifyDir, { recursive: true });
  const statePath = path.join(verifyDir, `${batchId}.json`);
  assertNotSymlink(statePath, 'watch state file');
  const existing = readExistingState(statePath);
  for (const k of ['mergedPrs', 'filedIssues']) assertArrayField(existing, k);
  for (const k of ['mode', 'lastEvent']) assertStringField(existing, k);
  assertProbeResultsField(existing);

  // Current queue/merge order first, then any previously recorded PRs; deduped.
  const mergedRaw = [...(input.mergedPrs || []), ...(existing.mergedPrs || [])];
  for (const value of mergedRaw) {
    if (value === null || value === undefined || (typeof value === 'string' && value.trim() === '') || (typeof value !== 'string' && !(typeof value === 'number' && Number.isFinite(value)))) {
      throw new TypeError('mergedPrs entries must be strings or numbers');
    }
  }
  const mergedPrs = dedupePrs(mergedRaw);
  const probeResults = {
    ...normalizeProbeResults(existing.probeResults),
    ...normalizeProbeResults(input.probeResults),
  };
  const mergedKeys = new Set(mergedPrs.map((id) => String(id)));
  const orphanProbeIds = Object.keys(probeResults).filter((id) => !mergedKeys.has(id));
  if (orphanProbeIds.length > 0) {
    throw new Error(`probeResults ids absent from mergedPrs: ${orphanProbeIds.join(', ')}`);
  }
  const probed = mergedPrs.filter((id) => Object.prototype.hasOwnProperty.call(probeResults, String(id)));
  const unprobed = mergedPrs.filter((id) => !Object.prototype.hasOwnProperty.call(probeResults, String(id)));
  const filedRaw = [...(existing.filedIssues || []), ...(input.filedIssues || [])];
  for (const value of filedRaw) {
    if (typeof value !== 'string' || value.trim() === '') throw new TypeError('filedIssues entries must be strings');
  }
  const filedIssues = dedupeStrings(filedRaw);

  const state = {
    batchId,
    mode: input.mode !== undefined ? input.mode : (existing.mode !== undefined ? existing.mode : null),
    lastEvent: input.lastEvent !== undefined ? input.lastEvent : (existing.lastEvent !== undefined ? existing.lastEvent : null),
    mergedPrs,
    probed,
    unprobed,
    probeResults,
    filedIssues,
  };

  const tmpPath = `${statePath}.tmp-${process.pid}`;
  assertNotSymlink(tmpPath, 'watch state temp file');
  fs.writeFileSync(tmpPath, `${JSON.stringify(state, null, 2)}\n`, 'utf8');
  fs.renameSync(tmpPath, statePath);
  return state;
}

const READ_ONLY_SUBCOMMANDS = new Set(['status', 'doctor', 'check', '--help', '-h', 'help']);

function isBatchToken(token) {
  const bare = token.replace(/\.exe$/i, '');
  return bare === 'sdw-batch' || bare.endsWith('/sdw-batch') || bare.includes('sdw_batch.cjs');
}

function isRunToken(token) {
  const bare = token.replace(/\.exe$/i, '');
  return bare === 'sdw-run' || bare.endsWith('/sdw-run') || bare.includes('sdw_run.cjs');
}

const PURE_SAFE_COMMANDS = new Set([
  'echo', 'printf', 'grep', 'rg', 'cat', 'head', 'tail', 'wc', 'ls',
  'sort', 'jq', 'tr', 'cut', 'uniq', 'true', 'false', 'pwd', 'date',
  'dirname', 'basename', 'realpath', 'readlink', 'sleep', 'test', '[',
]);
const PURE_PIPE_FILTERS = new Set(['grep', 'rg', 'cat', 'head', 'tail', 'wc', 'tr', 'cut', 'uniq', 'jq']);

// Strict positive allowlist: a read-only watcher command passes ONLY if every
// segment matches an explicitly safe read-only command shape. Anything outside
// this allowlist (arbitrary shells, interpreters, decoders, redirects, globs,
// substitutions, unknown flags, mutating sdw-batch/sdw-run) fails closed.
function isSafeReadOnlySegment(rawSegment, isPipeConsumer) {
  const seg = rawSegment.trim();
  if (!seg) return true;
  // Unwrap trivial 'if true; then ...' / 'for i in 1; do ...' headers and 'fi'/'done'
  const stripped = seg
    .replace(/^(?:then|do|else|elif|if\s+true|for\s+[A-Za-z_][A-Za-z0-9_]*\s+in\s+[A-Za-z0-9_.,\s]+)\s+/i, '')
    .replace(/^(?:fi|done)$/i, '')
    .trim();
  if (!stripped) return true;
  if (/^(?:if\s+true|for\s+[A-Za-z_][A-Za-z0-9_]*\s+in\s+[A-Za-z0-9_.,\s]+)$/i.test(stripped)) return true;

  // Reject any redirect, brace-group, substitution, or glob outside exact safe literal controls
  if (/[<>]|`|\$\(|<\(|>\(|<<</.test(stripped)) return false;
  if (/^\{(?:\s|$)|(?:\s|^)\}$/.test(stripped)) return false;

  // Normalize simple quote/backslash word-joins ONLY to inspect sdw-batch / sdw-run tokens
  const norm = stripped.replace(/\\(.)/gs, '$1').replace(/['"]/g, '');
  if (/\{[^}]*\}/.test(norm)) {
    if (/^echo\s+\{[A-Za-z0-9_.,-]+\}$/.test(norm)) return !isPipeConsumer;
    if (/^sdw-\{(?:batch|run)\}\s+(?:status|doctor|check|--help|-h|help)(?:\s+[A-Za-z0-9._-]+)*$/.test(norm)) return !isPipeConsumer;
    return false;
  }
  if (/[*?\[\]]/.test(norm)) return false;

  const words = norm.split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const first = words[0];
  const base = first.split('/').pop().replace(/\.exe$/i, '');

  // Pipe consumers must be pure non-executing text filters only (never shells, xargs, interpreters, or wrappers).
  if (isPipeConsumer && !PURE_PIPE_FILTERS.has(base)) return false;

  // Safe fixed wrapper forms used by existing read-only controls
  if (!isPipeConsumer && (
    (base === 'timeout' && words[1] && /^\d+$/.test(words[1]) && words[2] === 'echo') ||
    (base === 'nice' && words[1] === '-n' && words[2] && /^\d+$/.test(words[2]) && words[3] === 'echo') ||
    (base === 'env' && words.slice(1).find((w) => !/^[A-Za-z_][A-Za-z0-9_]*=/.test(w)) === 'echo') ||
    (base === 'xargs' && words[1] === 'echo') ||
    (base === 'eval' && words[1] === 'echo' && !norm.includes('$')) ||
    ((base === 'bash' || base === 'sh') && words[1] === '-c' && words[2] === 'echo' && !norm.includes('$'))
  )) {
    return words.slice(1).every((w) => !isBatchToken(w) && !isRunToken(w));
  }

  // Exact node invocation of SDW read-only scripts
  if (!isPipeConsumer && base === 'node' && words[1]) {
    const script = words[1];
    if (isBatchToken(script) || isRunToken(script)) {
      const sub = words[2];
      return Boolean(sub && READ_ONLY_SUBCOMMANDS.has(sub));
    }
    if (script.includes('sdw_monitor.cjs')) {
      return true;
    }
    return false;
  }

  // Direct sdw-batch / sdw-run CLI: ONLY read-only subcommands allowed
  if (!isPipeConsumer && (isBatchToken(first) || isRunToken(first))) {
    const sub = words[1];
    return Boolean(sub && READ_ONLY_SUBCOMMANDS.has(sub));
  }

  // Pure read-only utilities (reject sort --compress-program, rg --pre, or $ in option values)
  if (PURE_SAFE_COMMANDS.has(base)) {
    const rest = words.slice(1);
    for (let i = 0; i < rest.length; i++) {
      const w = rest[i];
      if (base === 'sort' && (/^--(?:compress|out)/i.test(w) || /^-[A-Za-z]*o/i.test(w))) return false;
      if (base === 'jq' && (/^--in-place/i.test(w) || /^-[A-Za-z]*i/.test(w))) return false;
      if (base === 'rg' && /^--pre(?:\$|=|$)/i.test(w)) return false;
      if (w.includes('$') && (/^--?[A-Za-z0-9_-]+=/.test(w) || (i > 0 && /^--?[A-Za-z0-9_-]+$/.test(rest[i - 1])))) {
        return false;
      }
      if (isBatchToken(w) || isRunToken(w)) return false;
    }
    return true;
  }

  // Everything else (arbitrary shells, python/node -e/perl/ruby/awk, decoders, launchers, unknown binaries) fails closed.
  return false;
}

function guardReadOnlyCommand(command) {
  const text = Array.isArray(command) ? command.join(' ') : String(command || '');
  const trimmed = text.trim();
  if (!trimmed) {
    return { allowed: true, exitCode: 0, reason: '' };
  }
  const reject = (detail) => ({
    allowed: false,
    exitCode: 1,
    reason: `read-only watcher rejected ${detail}: ${trimmed}`,
  });
  // Fail closed immediately on any substitution, redirect, or herestring operator
  if (/`|\$\(|<\(|>\(|<<</.test(trimmed)) {
    return reject('command substitution or herestring');
  }
  // Split into sequential commands (&&, ||, &, ;, newline), then pipelines (|)
  const seqParts = trimmed.split(/(?:&&|\|\||[;&\n])+/);
  for (const seq of seqParts) {
    const pipeParts = seq.split('|');
    for (let p = 0; p < pipeParts.length; p++) {
      if (!isSafeReadOnlySegment(pipeParts[p], p > 0)) {
        const normSeg = pipeParts[p].replace(/\\(.)/gs, '$1').replace(/['"]/g, '');
        const kind = /batch/i.test(normSeg) ? 'mutating sdw-batch command'
          : (/run/i.test(normSeg) ? 'mutating sdw-run command' : 'unallowlisted command');
        return reject(kind);
      }
    }
  }
  return { allowed: true, exitCode: 0, reason: '' };
}

function extractGitArchive(repoRoot, ref, destDir) {
  if (String(ref).trim().startsWith('-')) {
    throw new Error('withIsolatedProbe ref must be a tree-ish, not a git option');
  }
  return new Promise((resolve, reject) => {
    const git = spawn('git', ['archive', '--', String(ref).trim()], { cwd: repoRoot });
    const tar = spawn('tar', ['-x', '-C', destDir]);
    let gitStderr = '';
    let tarStderr = '';
    let gitDone = false;
    let tarDone = false;
    let settled = false;
    const fail = (err) => {
      if (settled) return;
      settled = true;
      try { git.kill(); } catch (_) {}
      try { tar.kill(); } catch (_) {}
      reject(err);
    };
    const succeedIfDone = () => {
      if (!settled && gitDone && tarDone) {
        settled = true;
        resolve();
      }
    };
    git.stderr.on('data', (chunk) => { gitStderr += chunk; });
    tar.stderr.on('data', (chunk) => { tarStderr += chunk; });
    git.on('error', fail);
    tar.on('error', fail);
    git.stdout.on('error', fail);
    tar.stdin.on('error', () => {});
    git.stdout.pipe(tar.stdin);
    git.on('close', (code) => {
      gitDone = true;
      if (code !== 0) return fail(new Error(`git archive failed (${code}): ${gitStderr.trim() || ref}`));
      succeedIfDone();
    });
    tar.on('close', (code) => {
      tarDone = true;
      if (code !== 0) return fail(new Error(`tar extraction failed (${code}): ${tarStderr.trim()}`));
      succeedIfDone();
    });
  });
}

function makeTreeOwnerWritable(target) {
  let stat;
  try {
    stat = fs.lstatSync(target);
  } catch (_) {
    return;
  }
  // Never chmod or recurse through a symlink: that would act on the
  // outside target instead of the probe tree.
  if (stat.isSymbolicLink()) return;
  if (stat.isDirectory()) {
    try { fs.chmodSync(target, 0o700); } catch (_) {}
    let entries = [];
    try { entries = fs.readdirSync(target); } catch (_) { return; }
    for (const entry of entries) makeTreeOwnerWritable(path.join(target, entry));
    return;
  }
  try { fs.chmodSync(target, 0o600); } catch (_) {}
}

function pathStillExists(target) {
  try {
    fs.lstatSync(target);
    return true;
  } catch (_) {
    return false;
  }
}

async function withIsolatedProbe(options, callback) {
  if (!options || typeof options !== 'object' || Array.isArray(options)) {
    throw new TypeError('withIsolatedProbe requires an options object');
  }
  if (typeof callback !== 'function') {
    throw new TypeError('withIsolatedProbe requires a callback function');
  }
  const repoRoot = path.resolve(options.repoRoot || process.cwd());
  const ref = options.ref || options.mergeSha || options.sha;
  if (!ref || !String(ref).trim()) {
    throw new Error('withIsolatedProbe requires a ref (commit to archive)');
  }
  const refText = String(ref).trim();
  if (refText.startsWith('-')) {
    throw new Error('withIsolatedProbe ref must be a tree-ish, not a git option');
  }
  const repoCanonical = canonicalPath(repoRoot);
  const tmpBase = canonicalPath(os.tmpdir());
  if (tmpBase === repoCanonical || tmpBase.startsWith(repoCanonical + path.sep)) {
    throw new Error('TMPDIR must resolve outside the watched repository');
  }
  const label = String(options.label || '').trim().replace(/[^A-Za-z0-9._-]/g, '-');
  const prefix = path.join(os.tmpdir(), label ? `sdw-verify-${label}-` : 'sdw-verify-');
  const dir = fs.mkdtempSync(prefix);
  try {
    await extractGitArchive(repoRoot, refText, dir);
    return await callback(dir);
  } finally {
    try {
      // Never recurse through a symlink swapped in for the extraction dir.
      if (fs.lstatSync(dir).isSymbolicLink()) fs.unlinkSync(dir);
      else fs.rmSync(dir, { recursive: true, force: true });
    } catch (_) {
      // A probe callback may leave read-only directories (e.g. mode 0555)
      // that plain rmSync cannot empty. Retry once after restoring owner
      // write permission on the probe tree (never through symlinks), and
      // surface any remaining cleanup failure instead of swallowing it.
      try {
        makeTreeOwnerWritable(dir);
        if (fs.lstatSync(dir).isSymbolicLink()) fs.unlinkSync(dir);
        else fs.rmSync(dir, { recursive: true, force: true });
      } catch (_) {}
      if (pathStillExists(dir)) throw new Error(`withIsolatedProbe cleanup failed: ${dir}`);
    }
  }
}

function parseRecordArgs(args) {
  let root = null;
  let json = null;
  let inputFile = null;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--root') {
      root = args[++i];
      if (!root) return { error: 'Missing value for --root.' };
    } else if (arg === '--json') {
      json = args[++i];
      if (!json) return { error: 'Missing value for --json.' };
    } else if (arg === '--input') {
      inputFile = args[++i];
      if (!inputFile) return { error: 'Missing value for --input.' };
    } else {
      return { error: `Unknown argument "${arg}". Use --help for usage.` };
    }
  }
  if (!json && !inputFile) return { error: 'record requires --json <state-json> or --input <state-json-file>.' };
  let parsed;
  try {
    parsed = JSON.parse(json || fs.readFileSync(inputFile, 'utf8'));
  } catch (err) {
    return { error: `Unable to parse record input JSON: ${err.message}` };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { error: 'record input must be a JSON object.' };
  }
  if (root) parsed.root = root;
  return { input: parsed };
}

function main(argv) {
  const args = argv.slice(2);
  const command = args[0];
  if (!command || command === '--help' || command === '-h' || command === 'help') {
    process.stdout.write(USAGE);
    process.exitCode = 0;
    return;
  }

  if (command === 'guard') {
    const cmd = args.slice(1).join(' ');
    if (!cmd.trim()) {
      process.stderr.write('Error: guard requires a command to check.\n');
      process.exitCode = 1;
      return;
    }
    const verdict = guardReadOnlyCommand(cmd);
    if (!verdict.allowed) {
      process.stderr.write(`${verdict.reason}\n`);
      process.exitCode = verdict.exitCode;
      return;
    }
    process.stdout.write(`allowed: ${cmd}\n`);
    process.exitCode = 0;
    return;
  }

  if (command === 'record') {
    const parsed = parseRecordArgs(args.slice(1));
    if (parsed.error) {
      process.stderr.write(`Error: ${parsed.error}\n`);
      process.exitCode = 1;
      return;
    }
    try {
      const state = recordWatchState(parsed.input);
      process.stdout.write(`${JSON.stringify(state, null, 2)}\n`);
      process.exitCode = 0;
    } catch (err) {
      process.stderr.write(`Error: ${err.message}\n`);
      process.exitCode = 1;
    }
    return;
  }

  process.stderr.write(`Error: Unknown argument "${command}". Use --help for usage.\n`);
  process.exitCode = 1;
}

if (require.main === module) {
  main(process.argv);
}

module.exports = {
  guardReadOnlyCommand,
  recordWatchState,
  withIsolatedProbe,
};
