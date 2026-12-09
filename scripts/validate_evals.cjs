#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

const FILE_KEYS = ['evals', 'skill_name'];
const CASE_KEYS = ['assertions', 'expected_output', 'id', 'prompt'];

function findProjectRoot(startDir) {
  let curr = path.resolve(startDir || process.cwd());
  while (true) {
    if (fs.existsSync(path.join(curr, 'skills')) && fs.existsSync(path.join(curr, 'package.json'))) {
      return curr;
    }
    if (fs.existsSync(path.join(curr, 'skills')) && fs.existsSync(path.join(curr, '.sdw'))) {
      return curr;
    }
    const parent = path.dirname(curr);
    if (parent === curr) break;
    curr = parent;
  }
  return path.resolve(startDir || process.cwd());
}

function productSkillNames(root) {
  const skillsDir = path.join(root, 'skills');
  if (!fs.existsSync(skillsDir) || !fs.statSync(skillsDir).isDirectory()) return null;
  return fs.readdirSync(skillsDir, { withFileTypes: true })
    .filter(e => e.isDirectory() && fs.existsSync(path.join(skillsDir, e.name, 'SKILL.md')))
    .map(e => e.name)
    .sort();
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function validateFile(rel, data, skillName, errors) {
  if (!isPlainObject(data)) {
    errors.push(rel + ': document: must be a JSON object');
    return;
  }

  for (const key of Object.keys(data)) {
    if (!FILE_KEYS.includes(key)) errors.push(rel + ': ' + key + ': unknown key');
  }

  if (typeof data.skill_name !== 'string') {
    errors.push(rel + ': skill_name: must be a string');
  } else if (data.skill_name !== skillName) {
    errors.push(rel + ': skill_name: skill_name mismatch, expected "' + skillName + '", got "' + data.skill_name + '"');
  }

  if (!Array.isArray(data.evals)) {
    errors.push(rel + ': evals: must be an array');
    return;
  }
  if (data.evals.length === 0) {
    errors.push(rel + ': evals: must be a non-empty array');
    return;
  }
  if (data.evals.length < 2) {
    errors.push(rel + ': evals: fewer than 2 eval cases (got ' + data.evals.length + ')');
  }

  const ids = [];
  data.evals.forEach((item, i) => {
    const where = rel + ': evals[' + i + ']';
    if (!isPlainObject(item)) {
      errors.push(where + ': must be an object');
      return;
    }
    for (const key of Object.keys(item)) {
      if (!CASE_KEYS.includes(key)) errors.push(where + ': ' + key + ': unknown key');
    }
    for (const key of CASE_KEYS) {
      if (!(key in item)) errors.push(where + ': ' + key + ': missing key');
    }
    if (typeof item.prompt !== 'string' || !item.prompt.trim()) {
      errors.push(where + ': prompt: must be a non-empty string');
    }
    if (typeof item.expected_output !== 'string' || !item.expected_output.trim()) {
      errors.push(where + ': expected_output: must be a non-empty string');
    }
    if (!Array.isArray(item.assertions)) {
      errors.push(where + ': assertions: must be an array');
    } else {
      if (item.assertions.length < 3) {
        errors.push(where + ': assertions: fewer than 3 assertions (got ' + item.assertions.length + ')');
      }
      item.assertions.forEach((assertion, j) => {
        if (typeof assertion !== 'string' || !assertion.trim()) {
          errors.push(where + ': assertions[' + j + ']: empty assertion');
        }
      });
    }
    if (!Number.isInteger(item.id) || item.id < 1) {
      errors.push(where + ': id: invalid id ' + JSON.stringify(item.id) + ' (must be an integer starting at 1)');
    } else {
      ids.push(item.id);
    }
  });

  if (ids.length !== data.evals.length) return;
  if (new Set(ids).size !== ids.length) {
    errors.push(rel + ': id: invalid id, values must be unique (got ' + ids.join(', ') + ')');
    return;
  }
  const sorted = [...ids].sort((a, b) => a - b);
  const expected = ids.map((_, i) => i + 1);
  if (sorted.some((id, i) => id !== expected[i])) {
    errors.push(rel + ': id: invalid id, values must run consecutively from 1 (got ' + ids.join(', ') + ')');
  }
}

function validateEvals(options = {}) {
  const root = path.resolve(options.root || findProjectRoot(process.cwd()));
  const errors = [];
  const skillNames = productSkillNames(root);
  if (!skillNames) {
    return { ok: false, root: root.replace(/\\/g, '/'), files: 0, skills: 0, errors: ['(skills): core: skills/ directory not found'] };
  }

  let files = 0;
  for (const skillName of skillNames) {
    const rel = 'skills/' + skillName + '/evals/evals.json';
    const file = path.join(root, 'skills', skillName, 'evals', 'evals.json');
    if (!fs.existsSync(file)) {
      errors.push(rel + ': file: missing eval file');
      continue;
    }
    files += 1;
    let data;
    try {
      data = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (err) {
      errors.push(rel + ': json: ' + err.message);
      continue;
    }
    validateFile(rel, data, skillName, errors);
  }

  return {
    ok: errors.length === 0,
    root: root.replace(/\\/g, '/'),
    files,
    skills: skillNames.length,
    errors
  };
}

function printUsage() {
  console.log('Usage: node scripts/validate_evals.cjs [--root <path>] [--json]');
}

function main() {
  const argv = process.argv.slice(2);
  let root = null;
  let json = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--json') json = true;
    else if (arg === '--help' || arg === '-h') {
      printUsage();
      process.exit(0);
    } else if (arg === '--root') root = argv[++i];
    else if (arg.startsWith('--root=')) root = arg.slice(7);
    else {
      console.error('Unknown argument: ' + arg);
      process.exit(1);
    }
  }

  const result = validateEvals({ root });

  if (json) {
    console.log(JSON.stringify(result, null, 2));
  } else if (result.ok) {
    console.log('Validated ' + result.files + ' eval files across ' + result.skills + ' skills');
  } else {
    for (const error of result.errors) {
      console.error('[validate_evals] ERROR: ' + error);
    }
    console.error('[validate_evals] FAIL: ' + result.errors.length + ' violation(s) found.');
  }

  process.exit(result.ok ? 0 : 1);
}

if (require.main === module) {
  main();
}

module.exports = {
  validateEvals,
  findProjectRoot
};
