'use strict';

// Spec 00378: failing-first tests for the ad-hoc sdw-verify skill and its
// read-only adversarial verification protocol. Task 1 pins AC1-AC5; Task 2
// pins AC6-AC9 (declined-plan fallback, isolated mutating probes, report
// categories, and interactive per-finding follow-up routing).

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

function cuesNear(text, anchor, expected, distance = 600) {
  const pattern = new RegExp(anchor.source, anchor.flags.includes('g') ? anchor.flags : `${anchor.flags}g`);
  let match;
  while ((match = pattern.exec(text)) !== null) {
    const start = Math.max(0, match.index - distance);
    const end = Math.min(text.length, match.index + match[0].length + distance);
    if (expected.test(text.slice(start, end))) return true;
    if (match[0].length === 0) pattern.lastIndex += 1;
  }
  return false;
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

test('AC6: declining or not explicitly approving the plan executes no probes and reports verification did not run', () => {
  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');
  const declineOrNotApproved = /declin\w*|(?:does|do|did)\s+not\s+(?:explicitly\s+)?approv\w*|not\s+explicitly\s+approv\w*|without\s+(?:explicit\s+)?(?:plan\s+)?approv\w*|no\s+(?:explicit\s+)?(?:plan\s+)?approval|(?:ignor\w*|ambigu\w*)[^\n]*approv\w*/i;
  const noProbes = /(?:execute|run|perform)s?\s+no\s+probes?|(?:no|zero)\s+probes?(?:\s+(?:are|will\s+be|shall\s+be|must\s+be))?\s*(?:run|executed|performed)|probes?[^\n]*(?:must\s+not|never|are\s+not|not)[^\n]*(?:run|executed|performed)|(?:never|do\s+not|does\s+not|did\s+not|must\s+not|will\s+not|shall\s+not)\s+(?:execute|run|perform)[^\n]*probes?/i;
  const didNotRun = /verification\s+did\s+not\s+run/i;

  assert.match(protocol, declineOrNotApproved, 'protocol must cover a declined plan or a non-approval reply');
  assert.match(protocol, noProbes, 'declining or not approving the plan must execute no probes');
  assert.match(protocol, didNotRun, 'declining or not approving the plan must report "verification did not run"');
  assert.ok(
    cuesNear(protocol, declineOrNotApproved, noProbes, 500),
    'the declined / non-approved path must be linked to executing no probes'
  );
  assert.ok(
    cuesNear(protocol, declineOrNotApproved, didNotRun, 500),
    'the declined / non-approved path must be linked to reporting "verification did not run"'
  );
});

test('AC7: approved probes keep the inspected branch, specification, registry, and git history unchanged and isolate mutating probes in a temporary copy or worktree', () => {
  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');
  const approvedProbes = /approv\w*[^\n]{0,80}probes?|probes?[^\n]{0,80}approv\w*/i;
  const mutatingProbe = /mutating\s+probes?|probes?[^\n]{0,80}mutat\w*/i;
  const isolation = /isolat\w*[^\n]{0,80}(?:temp(?:orary)?\s+copy|worktree)|(?:temp(?:orary)?\s+copy|worktree)[^\n]{0,80}isolat\w*/i;
  const readOnlyCue = /unchanged|untouched|must not modify|never modify|do not modify|without modifying|read[- ]?only|never change|not change|byte-identical/i;

  assert.match(protocol, approvedProbes, 'probe execution must be scoped to approved probes');
  assert.match(protocol, mutatingProbe, 'protocol must address mutating probes');
  assert.match(protocol, isolation, 'mutating probes must run only in an isolated temporary copy or worktree');
  assert.ok(
    cuesNear(protocol, mutatingProbe, isolation, 400),
    'the isolation rule must be tied to mutating probes'
  );

  for (const surface of ['branch', 'specification', 'registry', 'git history']) {
    const surfacePattern = new RegExp(surface.replace(' ', '\\s+'), 'i');
    assert.ok(
      cuesNear(protocol, surfacePattern, readOnlyCue, 300),
      `approved probes must keep the inspected ${surface} unchanged`
    );
  }
});

test('Negative AC7: a mutating probe without an isolated temporary copy or worktree is refused or isolated before execution and never mutates the inspected branch', () => {
  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');
  const missingIsolation = /(?:without|no|missing|unavailable|lacks?|cannot|unless|if\s+not|not\s+inside)[^\n]{0,160}(?:isolat\w*|temp(?:orary)?\s+copy|worktree)/i;
  const refusedOrPreIsolated = /(?:refus\w*|reject\w*|block\w*|deny\w*|declin\w*|forbid\w*|(?:must\s+not|never|do\s+not|will\s+not)[^\n]{0,80}(?:run|execute|perform|proceed|start)\s+(?:the\s+)?(?:mutating\s+)?probes?)|isolat\w*[^\n]{0,80}before\s+(?:execution|running)|before\s+execution/i;
  const branchNeverMutated = /(?:inspected\s+)?branch[^\n]{0,200}(?:unchanged|untouched|byte-identical|never\s+(?:be\s+)?mutat\w*|not\s+(?:be\s+)?mutat\w*|(?:must\s+not|never|do\s+not)[^\n]{0,80}(?:mutat\w*|modif\w*|chang\w*))|(?:never|must\s+not|do\s+not)[^\n]{0,80}(?:mutat\w*|modif\w*|chang\w*)[^\n]{0,80}(?:inspected\s+)?branch/i;

  assert.ok(
    cuesNear(protocol, /mutating\s+probes?/i, missingIsolation, 600),
    'protocol must cover a mutating probe requested without an isolated temporary copy or worktree'
  );
  assert.ok(
    cuesNear(protocol, /mutating\s+probes?/i, refusedOrPreIsolated, 600) ||
      cuesNear(protocol, missingIsolation, refusedOrPreIsolated, 400),
    'a mutating probe without isolation must be refused or isolated before execution'
  );
  assert.match(protocol, branchNeverMutated, 'the inspected branch must never be mutated by probes');
});

test('AC8: report includes confirmed findings, unverified items, quality or adversarial observations, and suggested follow-up fixes or specifications while separating evidence from uncertainty', () => {
  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');

  assert.match(protocol, /report(?:ing)?/i, 'protocol must produce a report');
  assert.match(protocol, /confirmed\s+findings?/i, 'report must include confirmed findings');
  assert.match(
    protocol,
    /unverified[^\n]{0,60}(?:items?|findings?|observations?)|(?:items?|findings?|observations?)[^\n]{0,60}unverified/i,
    'report must include unverified items'
  );
  assert.match(
    protocol,
    /(?:quality|adversarial)[^\n]{0,80}observations?|observations?[^\n]{0,80}(?:quality|adversarial)/i,
    'report must include quality or adversarial observations'
  );
  assert.match(
    protocol,
    /(?:suggest\w*|propos\w*)[^\n]{0,100}follow[- ]?up[^\n]{0,100}(?:fix(?:es)?|specifications?)|follow[- ]?up[^\n]{0,100}(?:fix(?:es)?|specifications?)[^\n]{0,100}(?:suggest\w*|propos\w*)/i,
    'report must include suggested follow-up fixes or specifications'
  );
  assert.match(protocol, /evidence[- ]backed|backed\s+by\s+evidence|grounded\s+in\s+(?:concrete\s+)?evidence/i, 'report must tie confirmed findings to evidence');
  assert.match(protocol, /uncertain(?:ty)?/i, 'report must identify uncertainty');

  const separatesEvidenceFromUncertainty = [
    /(?:confirmed\s+findings?|evidence[- ]backed)[^\n]{0,160}(?:\bfrom\b|\bvs\.?\b|\bversus\b|\bseparat\w*|\bdistinguish\w*|\bunlike\b|\bnot\b)[^\n]{0,160}(?:unverified|uncertain)/i,
    /(?:unverified|uncertain(?:ty)?)[^\n]{0,160}(?:\bfrom\b|\bvs\.?\b|\bversus\b|\bseparat\w*|\bdistinguish\w*|\bunlike\b|\bnot\b)[^\n]{0,160}(?:confirmed\s+findings?|evidence[- ]backed)/i,
    /(?:unverified|uncertain(?:ty)?)[^\n]{0,160}(?:never|must\s+not|not)[^\n]{0,160}(?:silently\s+)?(?:convert\w*|treat\w*|report\w*|present\w*)[^\n]{0,160}(?:confirmed|evidence[- ]backed|a\s+pass|pass)/i,
    /unverified[^\n]{0,160}(?:not\s+evidence|not\s+confirmed|no\s+evidence|uncertain)/i,
    /evidence[- ]backed[^\n]{0,80}only/i
  ];
  assert.ok(
    separatesEvidenceFromUncertainty.some((pattern) => pattern.test(protocol)),
    'report must clearly separate evidence-backed confirmed findings from uncertainty / unverified items'
  );
});

test('Negative AC8: errored, timed-out, or inconclusive probes are reported as unverified or evidence-backed findings, never silently converted into a pass', () => {
  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');
  const probeFailure = /(?:probes?|checks?|experiments?)[^\n]{0,160}(?:error\w*|fail\w*|time[sd]?\s*out|timeout|inconclusive|indeterminate)|(?:error\w*|fail\w*|time[sd]?\s*out|timeout|inconclusive|indeterminate)[^\n]{0,160}(?:probes?|checks?|experiments?)/i;
  const unverifiedOrFinding = /unverified[^\n]{0,100}(?:items?|findings?|observations?)|confirmed\s+findings?|evidence[- ]backed/i;

  assert.match(protocol, probeFailure, 'protocol must address probes that error, time out, or yield inconclusive output');
  assert.ok(
    cuesNear(protocol, probeFailure, unverifiedOrFinding, 500),
    'failed or inconclusive probes must be reported as unverified items or evidence-backed findings'
  );
  assert.match(
    protocol,
    /(?:never|must\s+not|do\s+not|not)[^\n]{0,120}(?:silently\s+)?(?:convert\w*|treat\w*|report\w*|present\w*)[^\n]{0,120}(?:a\s+)?pass|(?:never|must\s+not|do\s+not|not)[^\n]{0,120}(?:a\s+)?pass[^\n]{0,120}(?:convert|treat|report|present)/i,
    'failed or inconclusive probes must never be silently converted into a pass'
  );
});

test('AC9: when reporting completes, the skill interactively asks which findings to convert and requires an explicit per-finding choice between an SCM issue and a local specification through sdw-spec', () => {
  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');
  const reportComplete = /(?:after|once|when)\s+(?:the\s+)?report(?:ing)?\s+(?:completes?|is\s+complete|finishes?|ends?)|after\s+(?:the\s+)?report(?:ing)?\b/i;
  const interactive = /interactiv\w*/i;
  const asksWhichFindings = /(?:ask\w*|prompt\w*|question\w*)[^\n]{0,120}which\s+findings?|which\s+findings?[^\n]{0,120}(?:convert|route|turn\s+into|create)/i;
  const perFinding = /per[- ]finding|(?:each|every)\s+finding[^\n]{0,80}(?:choice|choose|chooses|choosing|chosen|select\w*|pick)|(?:for|on)\s+each\s+finding/i;
  const scmIssue = /\bSCM\s+issue\b/i;
  const localSpec = /local\s+specification/i;
  const sdwSpec = /\bsdw-spec\b/i;

  assert.match(protocol, reportComplete, 'follow-up triage must start after reporting completes');
  assert.match(protocol, interactive, 'follow-up triage must be interactive');
  assert.match(protocol, asksWhichFindings, 'must ask the user which findings to convert');
  assert.match(protocol, perFinding, 'must require a per-finding choice');
  assert.match(protocol, scmIssue, 'must offer an SCM issue');
  assert.match(protocol, localSpec, 'must offer a local specification');
  assert.match(protocol, sdwSpec, 'local specifications must be authored through sdw-spec');
  assert.ok(
    cuesNear(protocol, /per[- ]finding|(?:each|every)\s+finding/i, /\bexplicit\w*/i, 300),
    'the per-finding choice must be explicit'
  );
  assert.ok(
    cuesNear(protocol, scmIssue, localSpec, 400) || cuesNear(protocol, localSpec, scmIssue, 400),
    'SCM issue and local specification must be offered as alternatives'
  );
  assert.ok(
    cuesNear(protocol, localSpec, sdwSpec, 400),
    'local specification creation must reference sdw-spec'
  );
  assert.ok(
    cuesNear(protocol, interactive, /which\s+findings?|per[- ]finding/i, 400),
    'the interactive prompt must ask which findings to convert'
  );
});

test('Negative AC9: without an explicit per-finding choice no finding is converted or routed automatically', () => {
  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');
  assert.match(
    protocol,
    /only\s+after\s+(?:the\s+)?user\s+(?:chooses?|selects?|approves?|confirms?)|(?:creates?|produces?|authors?)\s+(?:nothing|no)\b[^\n]{0,80}automatic|nothing\s+(?:is\s+)?(?:created|converted|authored|filed)\s+automatically|never\s+(?:creates?|converts?|files?|authors?|routes?)[^\n]{0,80}automatic|no\s+(?:finding|item|conversion)[^\n]{0,120}(?:without|until)[^\n]{0,120}(?:explicit|choice|choose|selected)/i,
    'follow-up conversion must wait for the user choice and never happen automatically'
  );
});
