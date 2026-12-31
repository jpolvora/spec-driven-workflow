#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

const FILE_KEYS = ['evals', 'skill_name'];
const CASE_KEYS = ['assertions', 'expected_output', 'id', 'prompt'];

function stripMatchingSurroundingQuotes(value) {
  const trimmed = String(value == null ? '' : value).trim();
  if (trimmed.length >= 2) {
    const first = trimmed[0];
    const last = trimmed[trimmed.length - 1];
    if ((first === '"' || first === "'") && first === last) {
      return trimmed.slice(1, -1);
    }
  }
  return trimmed;
}

function stripYamlComment(value) {
  const text = String(value == null ? '' : value);
  let quote = null;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quote) {
      if (quote === '"' && ch === '\\') { i++; continue; }
      if (ch === quote) {
        if (quote === "'" && text[i + 1] === "'") { i++; continue; }
        quote = null;
      }
      continue;
    }
    if ((ch === '"' || ch === "'") && (i === 0 || /[\s:[,\-]/.test(text[i - 1]))) {
      quote = ch;
      continue;
    }
    if (ch === '#' && (i === 0 || /\s/.test(text[i - 1]))) {
      return text.slice(0, i);
    }
  }
  return text;
}

const DISPATCHING_SKILLS = ['sdw-batch', 'sdw-code-review', 'sdw-fixer', 'sdw-retro', 'sdw-run', 'sdw-ship-pr'];
const ENVELOPE_RE = /model|effort|current/i;

const ASSERTABLE_STOPWORDS = new Set([
  'the', 'and', 'with', 'that', 'this', 'from', 'when', 'then', 'than', 'into',
  'only', 'also', 'must', 'have', 'will', 'shall', 'your', 'their', 'they',
  'them', 'over', 'each', 'such', 'more', 'most', 'some', 'any', 'all', 'for',
  'are', 'was', 'were', 'been', 'being', 'has', 'had', 'its', 'can', 'may',
  'should', 'would', 'could', 'while', 'where', 'which', 'what', 'who', 'whom',
  'whose', 'after', 'before', 'under', 'about', 'above', 'below', 'between',
  'other', 'same', 'very', 'just', 'does', 'done', 'not', 'but', 'you', 'our',
  'out', 'per', 'via'
]);

function significantTokens(text) {
  return new Set(
    String(text)
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter(word => word.length >= 4 && !ASSERTABLE_STOPWORDS.has(word))
  );
}

function ungroundedAssertions(item) {
  const context = significantTokens(`${item.prompt} ${item.expected_output}`);
  return item.assertions.filter(assertion => {
    const words = significantTokens(assertion);
    return ![...words].some(word => context.has(word));
  });
}

function invocationEntries(root, skillName) {
  const file = path.join(root, 'skills', skillName, 'SKILL.md');
  let content = '';
  try {
    content = fs.readFileSync(file, 'utf8');
  } catch (err) {
    return [skillName];
  }
  const frontmatter = content.match(/^---\s*\n([\s\S]*?)\n---/);
  const names = [];
  if (frontmatter) {
    const lines = frontmatter[1].split('\n');
    for (let i = 0; i < lines.length; i++) {
      const stripped = stripYamlComment(lines[i]);
      const inline = stripped.match(/^invocation_names:\s*\[(.*)\]\s*$/);
      if (inline) {
        names.push(...inline[1].split(',').map(v => stripMatchingSurroundingQuotes(stripYamlComment(v))).filter(Boolean));
        continue;
      }
      if (/^invocation_names:\s*$/.test(stripped)) {
        for (let j = i + 1; j < lines.length; j++) {
          const item = lines[j].match(/^\s+-\s*(.+?)\s*$/);
          if (!item) break;
          names.push(stripMatchingSurroundingQuotes(stripYamlComment(item[1])));
        }
      }
    }
  }
  return names.length > 0 ? names : [skillName];
}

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

function validateFile(rel, data, skillName, errors, entries, dispatching) {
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
    } else if (!entries.some(entry => item.prompt.includes(entry))) {
      errors.push(where + ': prompt: missing invocation entry (expected one of: ' + entries.join(', ') + ')');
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
      if (item.id === 2) {
        for (const assertion of ungroundedAssertions(item)) {
          errors.push(where + ': assertions: not assertable from this case prompt or expected_output: "' + assertion + '"');
        }
      }
    }
    if (!Number.isInteger(item.id) || item.id < 1) {
      errors.push(where + ': id: invalid id ' + JSON.stringify(item.id) + ' (must be an integer starting at 1)');
    } else {
      ids.push(item.id);
    }
  });

  if (dispatching) {
    const allAssertions = data.evals.flatMap(item =>
      isPlainObject(item) && Array.isArray(item.assertions) ? item.assertions : []
    );
    if (!allAssertions.some(assertion => typeof assertion === 'string' && ENVELOPE_RE.test(assertion))) {
      errors.push(rel + ': evals: missing envelope assertion (must name model, effort, or current)');
    }
  }

  if (ids.length !== data.evals.length) return;
  if (new Set(ids).size !== ids.length) {
    errors.push(rel + ': id: invalid id, values must be unique (got ' + ids.join(', ') + ')');
    return;
  }
  const misordered = ids.some((id, i) => id !== i + 1);
  if (misordered) {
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
    const entries = invocationEntries(root, skillName);
    validateFile(rel, data, skillName, errors, entries, DISPATCHING_SKILLS.includes(skillName));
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
