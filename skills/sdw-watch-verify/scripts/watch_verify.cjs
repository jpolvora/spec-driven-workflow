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

const SHELL_LAUNCHERS = new Set(['bash', 'sh', 'zsh', 'dash', 'ksh', 'ash']);
const SHELL_KEYWORDS = new Set(['if', 'then', 'else', 'elif', 'do', 'while', 'until', 'for', 'select', 'case', 'time', '!']);
const NON_EXECUTING_COMMANDS = new Set([
  'echo', 'printf', 'ls', 'cat', 'head', 'tail', 'grep', 'rg', 'wc', 'cmp', 'diff',
  'stat', 'test', '[', 'true', 'false', 'pwd', 'date', 'dirname', 'basename',
  'realpath', 'readlink', 'git', 'gh', 'jq', 'sleep', 'tr', 'cut', 'sort', 'uniq',
]);
const LAUNCHER_OPTION_SPECS = {
  env: { shortValue: 'uCS', shortFlag: 'i0', longValue: ['unset', 'chdir', 'split-string'], longFlag: ['ignore-environment', 'null', 'undefined', 'block-signal', 'help', 'version'] },
  sudo: { shortValue: 'CDghprTtUu', shortFlag: 'AbBEehiKklnsSvV', longValue: ['user', 'host', 'prompt', 'close-from', 'chdir', 'group', 'role', 'command-timeout', 'type', 'other-user'], longFlag: ['background', 'preserve-env', 'edit', 'set-home', 'login', 'shell', 'remove-timestamp', 'reset-timestamp', 'list', 'non-interactive', 'stdin', 'askpass', 'validate', 'version', 'help', 'bell'] },
  nice: { shortValue: 'n', shortFlag: '', longValue: ['adjustment'], longFlag: ['help', 'version'] },
  timeout: { shortValue: 'ks', shortFlag: 'v', longValue: ['kill-after', 'signal'], longFlag: ['verbose', 'foreground', 'help', 'version'] },
  xargs: { shortValue: 'IJRSCadEILnPs', shortFlag: '0ioprtx', longValue: ['arg-file', 'delimiter', 'max-lines', 'max-args', 'max-procs', 'max-chars', 'eof'], longFlag: ['no-run-if-empty', 'null', 'verbose', 'interactive', 'open-tty', 'exit', 'help', 'version', 'replace', 'no-input'] },
  nohup: { shortValue: '', shortFlag: '', longValue: [], longFlag: ['help', 'version'] },
  command: { shortValue: '', shortFlag: 'pvV', longValue: [], longFlag: ['help', 'version'] },
  exec: { shortValue: 'a', shortFlag: 'cl', longValue: [], longFlag: ['help'] },
  builtin: { shortValue: '', shortFlag: '', longValue: [], longFlag: ['help'] },
  time: { shortValue: 'fo', shortFlag: 'p', longValue: ['output', 'format'], longFlag: ['portability', 'verbose', 'quiet', 'help', 'version'] },
};

function commandBasename(word) {
  const clean = String(word || '').replace(/^[([{!]+/, '').replace(/\)+$/, '');
  const parts = clean.split('/');
  return parts[parts.length - 1].replace(/\.exe$/i, '');
}

function parseLauncherOptions(words, startIdx, launcher) {
  const spec = LAUNCHER_OPTION_SPECS[launcher];
  let idx = startIdx;
  let unknown = false;
  while (idx < words.length) {
    const word = words[idx].replace(/^[([{!]+/, '');
    if (!word) { idx++; continue; }
    if (word === '--') { idx++; break; }
    if ((launcher === 'env' || launcher === 'sudo') && /^[A-Za-z_][A-Za-z0-9_]*=/.test(word)) { idx++; continue; }
    if (word === '-' && (launcher === 'env' || launcher === 'sudo')) { idx++; continue; }
    if ((!word.startsWith('-') && !word.startsWith('+')) || word === '-' || word === '+') break;
    if (word.startsWith('--')) {
      const body = word.slice(2);
      const eq = body.indexOf('=');
      const opt = eq >= 0 ? body.slice(0, eq) : body;
      if (launcher === 'xargs' && opt === 'replace' && eq < 0 && words[idx + 1] === '{}') idx += 2;
      else if (spec.longValue.includes(opt)) idx += eq >= 0 ? 1 : 2;
      else if (spec.longFlag.includes(opt)) idx += 1;
      else { unknown = true; idx += 1; }
      continue;
    }
    if (launcher === 'nice' && /^-\d+$/.test(word)) { idx++; continue; }
    if (launcher === 'xargs' && word[1] === 'e') { idx++; continue; }
    const cluster = word.slice(1);
    let consumedNext = false;
    for (let pos = 0; pos < cluster.length; pos++) {
      const ch = cluster[pos];
      if (spec.shortValue.includes(ch)) {
        if (pos === cluster.length - 1) consumedNext = true;
        break;
      }
      if (spec.shortFlag.includes(ch)) continue;
      unknown = true;
      break;
    }
    idx += consumedNext ? 2 : 1;
  }
  return { idx, unknown };
}

function parseShellLauncherRejects(words, startIdx) {
  let idx = startIdx + 1;
  while (idx < words.length) {
    const word = words[idx].replace(/^[([{!]+/, '');
    if (!word) { idx++; continue; }
    if (word === '--') { idx++; break; }
    if ((!word.startsWith('-') && !word.startsWith('+')) || word === '-' || word === '+') break;
    if (word.startsWith('--')) {
      const body = word.slice(2);
      const eq = body.indexOf('=');
      const opt = eq >= 0 ? body.slice(0, eq) : body;
      idx += (opt === 'init-file' || opt === 'rcfile') && eq < 0 ? 2 : 1;
      continue;
    }
    const cluster = word.slice(1);
    let consumedNext = false;
    let result = null;
    for (let pos = 0; pos < cluster.length; pos++) {
      const ch = cluster[pos];
      if (ch === 'c') {
        const rest = cluster.slice(pos + 1);
        const code = rest ? rest.replace(/^=/, '') : words[idx + 1];
        result = { reject: Boolean(code && code.includes('$')) };
        break;
      }
      if (ch === 's' && !cluster.includes('c') && word.startsWith('-')) { result = { reject: false }; break; }
      if (ch === 'o' || ch === 'O') {
        if (pos === cluster.length - 1) consumedNext = true;
        break;
      }
      if ('ilreuxbvhHkmnptaBCEFPq'.includes(ch)) continue;
      break;
    }
    if (result) return result.reject;
    idx += consumedNext ? 2 : 1;
  }
  if (idx >= words.length) return false;
  return words[idx].replace(/^[([{!]+/, '').includes('$');
}

function guardReadOnlyCommand(command) {
  const text = Array.isArray(command) ? command.join(' ') : String(command || '');
  const trimmed = text.trim();
  if (!trimmed) return { allowed: true, exitCode: 0, reason: '' };

  // Dequote first: shell word-joining inside a token (backslash escapes,
  // mid-token single/double/backtick quotes, empty quotes) resolves to one
  // word, so resolve those joins before tokenizing instead of fragmenting
  // sdw-batch/sdw-run and allowing the command fail-open.
  // Fail closed on backtick substitution, command substitution $(...), process
  // substitution <(...)/>(...), or any herestring <<< — regardless of $.
  if (/`|\$\(|<\(|>\(|<<</.test(trimmed)) {
    return unresolvedExpansion();
  }
  // Fail closed on decoder/staging pipelines (base64 -d / xxd -r) or
  // interpreter -c/-e code assembling sdw/batch/run fragments via join/concat/decode.
  if (/\b(?:base64|xxd)\b/i.test(trimmed) && (/[<>|]/.test(trimmed) || /\b(?:ba|z|da|k|a)?sh\b/i.test(trimmed))) {
    return unresolvedExpansion();
  }
  if (/\b(?:python3?|node|perl|ruby)\b/i.test(trimmed) &&
      /(?:^|\s)(?:-[ce]|--eval)\b/i.test(trimmed) &&
      (/(?:join|concat|b64decode|from\s*\(|atob|decode)\s*\(/i.test(trimmed) || /\bsdw[_-]/i.test(trimmed)) &&
      /(sdw)/i.test(trimmed) && /(batch|run)/i.test(trimmed)) {
    return unresolvedExpansion();
  }
  const PURE_PIPE_FILTERS = new Set(['grep', 'rg', 'cat', 'head', 'tail', 'wc', 'tr', 'cut', 'uniq', 'jq']);
  const dequoted = trimmed.replace(/\\(.)/gs, '$1').replace(/['"`]/g, '');
  // Fail closed when an unresolved $ expansion is glued to an
  // sdw-batch/sdw-run fragment (e.g. 'sdw-$B'): the expansion cannot be
  // resolved statically, so it may produce a mutating command name.
  for (const chunk of dequoted.split(/[\s;|&<>()]+/).filter(Boolean)) {
    if (!chunk.includes('$')) continue;
    const stripped = chunk.replace(/\$\([^)]*\)|\$\{[^}]*\}|\$[A-Za-z0-9_]+|\$/g, '');
    const varNames = Array.from(
      chunk.matchAll(/\$\{([A-Za-z0-9_]+)\}|\$([A-Za-z0-9_]+)/g),
      (m) => (m[1] || m[2] || '').toLowerCase()
    );
    const hasFragment = stripped.includes('sdw') || stripped.includes('batch') || stripped.includes('run')
      || varNames.some((name) => name.includes('sdw'));
    if (!hasFragment) continue;
    const kind = chunk.includes('batch') ? 'sdw-batch'
      : (chunk.includes('run') ? 'sdw-run' : 'sdw-batch/sdw-run');
    return {
      allowed: false,
      exitCode: 1,
      reason: `read-only watcher rejected mutating ${kind} command: ${trimmed}`,
    };
  }
  // Fail closed on unresolved expansion in command position: a leading
  // $VAR/${...} command ('$CMD run', '${CMD} run') or a brace-expanded
  // command token ('sdw-{batch,run}', 'sdw-{batch} run') cannot be resolved
  // statically, so it may produce a mutating sdw-batch/sdw-run command.
  // Expansions in argument position ('echo $HOME', 'echo {a,b}') are not in
  // command position and stay allowed, as does a brace expansion that can
  // only produce a read-only subcommand ('sdw-{batch} status').
  // Executing launchers (eval, shell -c, xargs, timeout, nice, env, sudo,
  // and the simple wrappers) execute their next command/code argument, so a
  // $ expansion in that executed position must fail closed even when launcher
  // options or a timeout duration precede it ('timeout 1 $CMD',
  // 'nice -n 10 $CMD', 'env -u FOO $CMD', 'sudo -u user $CMD',
  // 'xargs -I{} sh -c $CMD {}', 'eval $CMD'). Option values are consumed per
  // launcher spec, so no-argument flags ('env -i $CMD', 'sudo -n $CMD',
  // 'time -p $CMD', 'exec -c $CMD') and glued values ('sudo -uuser $CMD',
  // 'nice -n10 $CMD', 'xargs -I{} $CMD') still land on the executed word.
  // Expansions that are merely arguments to a resolved command
  // ('echo $HOME', 'timeout 1 echo $HOME', 'echo $CMD') stay allowed.
  // Reject any pipe into a non-pure-filter consumer (with or without $,
  // because printf or base64 pipelines can assemble mutating commands without $).
  const pipeParts = dequoted.split('|');
  if (pipeParts.length > 1) {
    for (let p = 1; p < pipeParts.length; p++) {
      const consumerWords = pipeParts[p].trim().split(/\s+/).filter(Boolean);
      let ci = 0;
      while (ci < consumerWords.length && (/^[A-Za-z_][A-Za-z0-9_]*=/.test(consumerWords[ci]) || SHELL_KEYWORDS.has(consumerWords[ci]) || /^[{()}]+$/.test(consumerWords[ci]))) ci++;
      const consumer = commandBasename((consumerWords[ci] || '').replace(/^[{()}]+|[{()}]+$/g, ''));
      if (consumer && !PURE_PIPE_FILTERS.has(consumer) && !isBatchToken(consumer) && !isRunToken(consumer) && consumer !== 'echo' && consumer !== 'xargs') {
        return unresolvedExpansion();
      }
      // Even wrapped shells/interpreters (echo | env sh, echo | timeout 1 sh, | xargs ...) fail closed.
      if (consumer === 'xargs' || consumer === 'env' || consumer === 'timeout' || consumer === 'sudo' || consumer === 'setsid' || consumer === 'stdbuf' || consumer === 'flock' || consumer === 'busybox' || SHELL_LAUNCHERS.has(consumer)) {
        return unresolvedExpansion();
      }
    }
  }
  const commandSegments = dequoted.split(/[\n;|&]+/).flatMap((part) => part.split('('));
  function unresolvedExpansion() {
    return {
      allowed: false,
      exitCode: 1,
      reason: `read-only watcher rejected unresolved command expansion: ${trimmed}`,
    };
  }
  for (const segment of commandSegments) {
    const words = segment.trim().split(/\s+/).filter(Boolean);
    let idx = 0;
    let unknownOption = false;
    let handled = false;
    while (idx < words.length && !handled) {
      const word = words[idx].replace(/^[([{!]+/, '');
      if (!word) { idx++; continue; }
      const strippedKeyword = word.replace(/\)+$/, '');
      if (SHELL_KEYWORDS.has(strippedKeyword) || (/^[A-Za-z0-9_*]+\)$/.test(word) && !word.includes('$'))) {
        if (strippedKeyword === 'for' || strippedKeyword === 'select') { handled = true; break; }
        idx++;
        continue;
      }
      if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(word) || /^[0-9]*[<>]/.test(word) || word === '>' || word === '<') { idx++; continue; }
      const name = commandBasename(words[idx]);
      if (name === 'coproc') {
        if (words.slice(idx + 1).some((w) => w.includes('$'))) return unresolvedExpansion();
        handled = true;
        break;
      }
      if (SHELL_LAUNCHERS.has(name)) {
        if (parseShellLauncherRejects(words, idx)) return unresolvedExpansion();
        handled = true;
        break;
      }
      if (name === 'eval') {
        if (words.slice(idx + 1).some((w) => w.includes('$'))) return unresolvedExpansion();
        handled = true;
        break;
      }
      if (Object.prototype.hasOwnProperty.call(LAUNCHER_OPTION_SPECS, name)) {
        if (name === 'env' && words.slice(idx + 1).some((w, i, arr) =>
          (/^--split-string=/.test(w) && w.includes('$')) ||
          ((w === '--split-string' || /^-[A-Za-z0-9]*S$/.test(w)) && (arr[i + 1] || '').includes('$')) ||
          (/^-[A-Za-z0-9]*S.+/.test(w) && w.includes('$')))) {
          return unresolvedExpansion();
        }
        const parsed = parseLauncherOptions(words, idx + 1, name);
        idx = parsed.idx;
        unknownOption = unknownOption || parsed.unknown;
        if (name === 'timeout' && idx < words.length) {
          if (words[idx].includes('$')) return unresolvedExpansion();
          idx++;
        }
        continue;
      }
      break;
    }
    if (handled || idx >= words.length) continue;
    const commandWord = words[idx].replace(/^[([{!]+/, '');
    if (commandWord.includes('$')) return unresolvedExpansion();
    if (unknownOption && words.slice(idx).some((w) => w.includes('$'))) return unresolvedExpansion();
    // Fail closed on unresolved $ expansions passed to any command not in the
    // explicit non-executing allowlist (covers arbitrary launchers/interpreters
    // such as stdbuf, setsid, flock, ionice, taskset, unshare, setpriv, runuser,
    // script, chroot, busybox, tini, dumb-init, rlwrap, python3 -c, node -e, etc.).
    const resolvedBase = commandBasename(commandWord);
    const restArgs = words.slice(idx + 1);
    if (!NON_EXECUTING_COMMANDS.has(resolvedBase) && restArgs.some((w) => w.includes('$'))) {
      return unresolvedExpansion();
    }
    // Even for allowlisted commands, reject $ inside ANY option-value form
    // (--opt=$CMD, --opt $CMD, git -c $CMD) that could name an executable.
    if (restArgs.some((w, i) => w.includes('$') && (
      /^--?[A-Za-z0-9_-]+=/.test(w) ||
      (i > 0 && /^--[A-Za-z0-9_-]+$/.test(restArgs[i - 1])) ||
      (i > 0 && /^-(?:compress-program|exec-path|pager|config|command|external-diff|ssh-command|exec|pre)$/i.test(restArgs[i - 1])) ||
      (resolvedBase === 'git' && i > 0 && restArgs[i - 1] === '-c')
    ))) {
      return unresolvedExpansion();
    }
    // Fail closed when an interpreter -c/-e code argument assembles sdw/batch/run
    // fragments dynamically (e.g. "".join(("sdw_","batch.cjs"))).
    if (/^(?:python3?|node|perl|ruby)$/i.test(resolvedBase) &&
        restArgs.some((w) => /^(?:-[ce]|--eval)$/i.test(w)) &&
        /\.(?:join|concat)\s*\(|join\s*\(/.test(restArgs.join(' ')) &&
        /(sdw)/i.test(restArgs.join(' ')) && /(batch|run)/i.test(restArgs.join(' '))) {
      return unresolvedExpansion();
    }
    if (/\{[^}]*\}/.test(words[idx]) && words.slice(idx + 1).some((w) => w.includes('$'))) return unresolvedExpansion();
    if (/\{[^}]*\}/.test(commandWord)) {
      let expanded = [commandWord];
      for (let round = 0; round < 4; round++) {
        const next = [];
        let changed = false;
        for (const tok of expanded) {
          const match = tok.match(/\{([^}]*)\}/);
          if (!match) { next.push(tok); continue; }
          changed = true;
          for (const alt of match[1].split(',')) {
            next.push(tok.slice(0, match.index) + alt + tok.slice(match.index + match[0].length));
          }
          if (next.length > 32) break;
        }
        expanded = next;
        if (!changed) break;
      }
      const touchesMutating = expanded.some((tok) => isBatchToken(tok) || isRunToken(tok)) || /(sdw|batch|run)/.test(commandWord);
      if (touchesMutating) {
        const nextWord = words[idx + 1];
        const allReadOnly = expanded.length > 0 && expanded.every((tok) => isBatchToken(tok) || isRunToken(tok));
        if (!(allReadOnly && nextWord && READ_ONLY_SUBCOMMANDS.has(nextWord))) {
          return {
            allowed: false,
            exitCode: 1,
            reason: `read-only watcher rejected brace-expanded command: ${trimmed}`,
          };
        }
      }
    }
  }
  // Tokenize on every shell separator/punctuation shape (whitespace, ';',
  // '|', '&', '<', '>', quotes, backticks, '$()', braces, backslash escapes,
  // '${IFS}'-style glue) so a mutating token glued to an operator is still
  // seen as its own token instead of bypassing the guard fail-open.
  // Reassemble arbitrary-length quoted/mixed-quote/bareword '+' concatenation chains
  // to a fixpoint (e.g. "sdw_"+"batch"+".cjs", 'a'+"b"+'c') before checking tokens.
  let reassembledTrimmed = trimmed;
  for (let pass = 0; pass < 16; pass++) {
    const next = reassembledTrimmed.replace(/(['"])\s*\+\s*(['"])/g, '');
    if (next === reassembledTrimmed) break;
    reassembledTrimmed = next;
  }
  const scanTokenMatches = (text) => {
    const matches = [...text.matchAll(/[A-Za-z0-9._/-]+/g)];
    const list = matches.map((m) => m[0]);
    for (let i = 0; i < list.length; i++) {
      const kind = isBatchToken(list[i]) ? 'sdw-batch' : (isRunToken(list[i]) ? 'sdw-run' : null);
      if (!kind) continue;
      let j = i + 1;
      while (j < list.length) {
        const between = text.slice(matches[j - 1].index + matches[j - 1][0].length, matches[j].index);
        if (!/[<>]/.test(between)) break;
        j++; // redirect/herestring target token is not an argv word: skip it
      }
      const next = list[j];
      if (next && READ_ONLY_SUBCOMMANDS.has(next)) continue;
      return {
        allowed: false,
        exitCode: 1,
        reason: `read-only watcher rejected mutating ${kind} command: ${trimmed}`,
      };
    }
    return null;
  };
  if (reassembledTrimmed !== trimmed) {
    const r = scanTokenMatches(reassembledTrimmed);
    if (r) return r;
  }
  // Fail closed on glob/brace fragments inside any word touching sdw/batch/run
  // (e.g. sdw_batch.[c]js, sdw_batch.{cjs}, sdw_{batch.cjs}, sdw_batch.c?js).
  let chunkSearchFrom = 0;
  for (const chunk of dequoted.split(/[\s;|&<>()]+/).filter(Boolean)) {
    const pos = dequoted.indexOf(chunk, chunkSearchFrom);
    chunkSearchFrom = pos >= 0 ? pos + chunk.length : chunkSearchFrom;
    if (!/[*?[\]]|\{[^}]*\}/.test(chunk)) continue;
    const norm = chunk.replace(/\[[^\]]*\]/g, '').replace(/[*?[\]{},]/g, '');
    if (/(sdw|batch|run)/i.test(norm)) {
      // Preserve explicit read-only brace control like 'sdw-{batch} status'.
      const nextTok = pos >= 0 ? dequoted.slice(pos + chunk.length).trim().split(/\s+/)[0] : '';
      if (nextTok && READ_ONLY_SUBCOMMANDS.has(nextTok)) continue;
      return {
        allowed: false,
        exitCode: 1,
        reason: `read-only watcher rejected pattern-expanded mutating command: ${trimmed}`,
      };
    }
  }
  const finalVerdict = scanTokenMatches(dequoted);
  if (finalVerdict) return finalVerdict;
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
