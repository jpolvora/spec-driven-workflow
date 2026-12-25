'use strict';

// Spec 00378 Task 1 (AC1-AC5): failing-first tests for the ad-hoc
// sdw-verify skill and its read-only adversarial verification protocol.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const REPO_ROOT = path.resolve(__dirname, '..');
const SKILL_DIR = path.join(REPO_ROOT, 'skills', 'sdw-verify');
const SKILL_MD = path.join(SKILL_DIR, 'SKILL.md');
const PROTOCOL_MD = path.join(SKILL_DIR, 'references', 'verify_protocol.md');

function readRequired(file, label) {
  assert.ok(
    fs.existsSync(file),
    `${label} must exist at ${path.relative(REPO_ROOT, file)}`
  );
  return fs.readFileSync(file, 'utf8');
}

function parseFrontmatter(text) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  assert.ok(match, 'SKILL.md must start with YAML frontmatter');
  return match[1];
}

function frontmatterValue(block, key) {
  const match = block.match(new RegExp(`^${key}:\\s*(.+)$`, 'm'));
  return match ? match[1].trim().replace(/^["']|["']$/g, '') : null;
}

function frontmatterList(block, key) {
  const match = block.match(new RegExp(`^${key}:\\s*\\r?\\n((?:[ \\t]+-[ \\t]+.+\\r?\\n?)+)`, 'm'));
  if (!match) return [];
  return [...match[1].matchAll(/-[ \t]+(.+)$/gm)]
    .map((item) => item[1].trim().replace(/^["']|["']$/g, ''));
}

function walkFiles(dir) {
  assert.ok(fs.existsSync(dir), `expected directory ${path.relative(REPO_ROOT, dir)} to exist`);
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walkFiles(full));
    else files.push(full);
  }
  return files;
}

test('AC1: skills/sdw-verify provides a manually invoked ad-hoc sdw-verify skill', () => {
  const skill = readRequired(SKILL_MD, 'sdw-verify Tier 1 entrypoint');
  const block = parseFrontmatter(skill);

  assert.equal(frontmatterValue(block, 'name'), 'sdw-verify', 'frontmatter name must be sdw-verify');
  const description = frontmatterValue(block, 'description');
  assert.ok(description && description.length > 0, 'frontmatter description is required');
  assert.match(description, /ad[- ]?hoc|manual/i, 'description names manual/ad-hoc verification');
  assert.match(description, /verif/i, 'description names verification');
  assert.ok(
    frontmatterList(block, 'invocation_names').includes('sdw-verify'),
    'invocation_names must include sdw-verify'
  );
  assert.match(skill, /^#\s+sdw-verify\b/m, 'SKILL.md must have the sdw-verify title');
  assert.match(skill, /references\/verify_protocol\.md/, 'SKILL.md must link references/verify_protocol.md');

  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');
  assert.ok(protocol.trim().length > 0, 'verify_protocol.md must not be empty');
});

test('AC1: sdw-verify is not wired into sdw-run or sdw-batch pipeline steps', () => {
  readRequired(SKILL_MD, 'sdw-verify Tier 1 entrypoint');
  readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');

  for (const pipelineSkill of ['sdw-run', 'sdw-batch']) {
    const dir = path.join(REPO_ROOT, 'skills', pipelineSkill);
    for (const file of walkFiles(dir)) {
      if (!/\.(md|cjs|js|json|txt|ya?ml)$/i.test(file)) continue;
      const rel = path.relative(REPO_ROOT, file).split(path.sep).join('/');
      const text = fs.readFileSync(file, 'utf8');
      assert.doesNotMatch(
        text,
        /\bsdw-verify\b/i,
        `${rel} must not wire sdw-verify into the ${pipelineSkill} automated pipeline`
      );
    }
  }
});

test('AC2: protocol inspects the current branch against a specification and grounds findings in code, test, or command evidence', () => {
  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');

  assert.match(protocol, /specification/i, 'must accept a specification input');
  assert.match(protocol, /current branch/i, 'must inspect the current branch');
  assert.match(protocol, /acceptance criteria/i, 'must assess acceptance criteria');
  assert.match(protocol, /invariants?/i, 'must assess invariants');
  assert.match(protocol, /edge cases?/i, 'must assess edge cases');
  assert.match(protocol, /implemented/i, 'must assess whether requirements are implemented');
  assert.match(protocol, /actually works|working behaviou?r/i, 'must assess whether behavior actually works');
  assert.match(protocol, /evidence/i, 'findings must carry evidence');
  assert.match(protocol, /\bcode\b/i, 'evidence names code');
  assert.match(protocol, /\btests?\b/i, 'evidence names tests');
  assert.match(protocol, /\bcommands?\b/i, 'evidence names commands');
  assert.match(protocol, /findings?/i, 'must report findings');
});

test('Negative: protocol requires a readable specification input and executes no probes without one', () => {
  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');

  const missingSpec = /(?:without|missing|unreadable|absent|no)\s+(?:a\s+)?(?:readable\s+)?specification/i;
  assert.match(protocol, missingSpec, 'must handle a missing or unreadable specification input');
  assert.match(
    protocol,
    /(?:fail|error|refus|abort|stop)[^.\n]*(?:clear|message|error)|clear[^.\n]*(?:message|error)/i,
    'missing specification input must fail with a clear message'
  );
  assert.match(
    protocol,
    /(?:execute|run|perform)s?\s+no\s+probes|(?:no|zero)\s+probes[^.\n]*(?:run|executed|performed)|probes?[^.\n]*(?:must not|never|are not)[^.\n]*(?:run|executed|performed)/i,
    'missing specification input must execute no probes'
  );
});

test('AC3: protocol keeps specification, branch, registry, and git history read-only', () => {
  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');
  const readOnlyCue = /read[- ]?only|without modifying|must not modify|do not modify|never modify|not modify|unchanged|untouched|never change/i;
  assert.match(protocol, readOnlyCue, 'protocol must state the read-only constraint');

  const readOnlyText = protocol
    .split(/\r?\n/)
    .filter((line) => readOnlyCue.test(line))
    .join('\n');

  for (const surface of ['specification', 'branch', 'registry', 'git history']) {
    assert.match(
      readOnlyText,
      new RegExp(surface.replace(' ', '\\s+'), 'i'),
      `read-only constraint must cover ${surface}`
    );
  }
});

test('AC4: protocol generates a fresh adversarial plan per run naming hypotheses, probe areas, checks/experiments, and expected failure signals', () => {
  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');

  assert.match(protocol, /fresh/i, 'plan must be fresh for each run');
  assert.match(protocol, /(?:each|every|per)\s+(?:run|invocation)/i, 'plan regenerates for each run');
  assert.match(protocol, /dynamic/i, 'plan must be dynamic');
  assert.match(protocol, /adversarial/i, 'plan must be adversarial');
  assert.match(
    protocol,
    /specification[^.\n]*observed implementation|observed implementation[^.\n]*specification|specification and (?:the )?implementation/i,
    'plan must derive from the specification and observed implementation'
  );
  assert.match(protocol, /hypothes[ei]s/i, 'plan must name hypotheses');
  assert.match(protocol, /probe areas?/i, 'plan must name probe areas');
  assert.match(protocol, /experiments?/i, 'plan must name proposed checks or experiments');
  assert.match(protocol, /expected failure signals?/i, 'plan must name expected failure signals');
});

test('AC5: protocol presents the plan and waits for explicit approval with approve, adjust, trim, or decline choices', () => {
  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');

  assert.match(protocol, /present[^.\n]*plan|show[^.\n]*plan/i, 'must present the generated plan to the user');
  assert.match(protocol, /explicit[^.\n]*approv/i, 'must require explicit approval');
  assert.match(protocol, /wait[^.\n]*approv|approv[^.\n]*before/i, 'must wait for approval before probing');
  assert.match(protocol, /before[^.\n]*probe/i, 'must gate probes behind approval');

  for (const [action, pattern] of [
    ['approve', /\bapprove(?:d|s)?\b|\bapproval\b/i],
    ['adjust', /\badjust(?:ment|ed|s)?\b/i],
    ['trim', /\btrim(?:ming|med|s)?\b/i],
    ['decline', /\bdeclin(?:e|ed|es|ing)\b/i]
  ]) {
    assert.match(protocol, pattern, `must allow the user to ${action} the plan`);
  }
});
