#!/usr/bin/env node
'use strict';

// Thin CLI over cleanup_core.cjs (00531 task 1: scan classification,
// bare clean plan printing, refused clean --path). Mutating plan-gated
// flows beyond the refused-path guard belong to later tasks.

const fs = require('node:fs');
const path = require('node:path');
const core = require('./cleanup_core.cjs');

function parseArgs(argv) {
  const opts = { root: process.cwd(), json: false, yes: false, plan: null, paths: [], subcommand: null };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!opts.subcommand && !arg.startsWith('-')) {
      opts.subcommand = arg;
    } else if (arg === '--json') {
      opts.json = true;
    } else if (arg === '--yes') {
      opts.yes = true;
    } else if (arg === '--root') {
      opts.root = argv[++i];
    } else if (arg.startsWith('--root=')) {
      opts.root = arg.slice('--root='.length);
    } else if (arg === '--plan') {
      opts.plan = argv[++i];
    } else if (arg.startsWith('--plan=')) {
      opts.plan = arg.slice('--plan='.length);
    } else if (arg === '--path') {
      opts.paths.push(argv[++i]);
    } else if (arg.startsWith('--path=')) {
      opts.paths.push(arg.slice('--path='.length));
    } else if (arg === '--help' || arg === '-h') {
      opts.help = true;
    } else {
      throw new Error(`unknown argument: ${arg}`);
    }
  }
  return opts;
}

function printUsage() {
  console.log('Usage: node sdw_cleanup.cjs <scan|clean> [--root <path>] [--json] [--plan <id> --yes] [--path <path>]');
}

function printHuman(data) {
  for (const category of ['needs-commit', 'disposable', 'keep', 'warn']) {
    const rows = data.entries.filter((e) => e.category === category);
    console.log(`${category} (${rows.length}):`);
    for (const row of rows) {
      console.log(`  ${row.path} - ${row.reason} [${row.action}]`);
    }
  }
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

function cmdScan(opts) {
  let data;
  try {
    data = core.scanProject(opts.root);
  } catch (err) {
    fail(err.message);
  }
  if (opts.json) console.log(JSON.stringify(data, null, 2));
  else printHuman(data);
}

function cmdClean(opts) {
  const rootAbs = path.resolve(opts.root || process.cwd());
  if (opts.yes && !opts.plan) {
    fail('refused: clean --yes requires a confirmed --plan <id>; nothing deleted');
  }
  let data;
  try {
    data = core.scanProject(rootAbs);
  } catch (err) {
    fail(err.message);
  }
  if (opts.paths.length > 0) {
    if (!opts.yes || !opts.plan) {
      const target = opts.paths[0];
      fail(`refused: ${target} needs a confirmed --plan <id> --yes before any deletion; nothing deleted`);
    }
    const dirs = core.resolveProjectDirs(rootAbs);
    const planFile = path.join(dirs.stateDir, 'cleanup-plans', `${opts.plan}.json`);
    for (const targetRaw of opts.paths) {
      const target = core.normalizeRel(targetRaw);
      const entry = data.entries.find((e) => core.normalizeRel(e.path) === target);
      if (!entry || entry.category !== 'disposable') {
        const found = entry ? `${entry.category} (${entry.reason})` : 'no classification';
        fail(`refused: ${target} is ${found}; clean --path deletes only disposable entries and tracked modifications stay byte-identical`);
      }
      if (!fs.existsSync(planFile)) {
        fail(`refused: cleanup plan "${opts.plan}" not found under stateDir/cleanup-plans/; nothing deleted`);
      }
      let plan = null;
      try { plan = JSON.parse(fs.readFileSync(planFile, 'utf8')); } catch (_) { plan = null; }
      const planned = plan && Array.isArray(plan.entries)
        ? plan.entries.some((e) => e && core.normalizeRel(e.path) === target && e.category === 'disposable')
        : false;
      if (!planned) {
        fail(`refused: cleanup plan "${opts.plan}" does not list ${target} as disposable; nothing deleted`);
      }
    }
    for (const targetRaw of opts.paths) {
      const target = core.normalizeRel(targetRaw);
      const abs = path.resolve(rootAbs, target);
      if (!core.isInside(rootAbs, abs)) {
        fail(`refused: ${target} resolves outside the project root; nothing deleted`);
      }
      fs.rmSync(abs, { recursive: true, force: true });
      console.log(`deleted ${target}`);
    }
    return;
  }
  if (opts.plan && opts.yes) {
    fail('refused: plan apply is not available in this scan foundation; nothing deleted');
  }
  if (opts.json) console.log(JSON.stringify(data, null, 2));
  else {
    printHuman(data);
    console.log('dry-run: nothing deleted');
  }
}

function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(err.message);
    printUsage();
    process.exit(1);
  }
  if (opts.help || !opts.subcommand) {
    printUsage();
    process.exit(opts.help ? 0 : 1);
  }
  if (opts.subcommand === 'scan') cmdScan(opts);
  else if (opts.subcommand === 'clean') cmdClean(opts);
  else fail(`unknown subcommand: ${opts.subcommand} (expected scan or clean)`);
}

main();
