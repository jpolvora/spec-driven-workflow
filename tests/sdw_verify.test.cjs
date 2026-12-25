'use strict';

// Spec 00378: failing-first tests for the ad-hoc sdw-verify skill and its
// read-only adversarial verification protocol. Task 1 pins AC1-AC5; Task 2
// pins AC6-AC9 (declined-plan fallback, isolated mutating probes, report
// categories, and interactive per-finding follow-up routing).

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const REPO_ROOT = path.resolve(__dirname, '..');
const SKILL_DIR = path.join(REPO_ROOT, 'skills', 'sdw-verify');
const SKILL_MD = path.join(SKILL_DIR, 'SKILL.md');
const PROTOCOL_MD = path.join(SKILL_DIR, 'references', 'verify_protocol.md');

function cleanEnv() {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  return env;
}

function runNodeScript(script, args = []) {
  return spawnSync(process.execPath, [script, ...args], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    env: cleanEnv()
  });
}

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

test('AC10: selecting no findings or choosing to create nothing creates no SCM issue, local specification, commit, push, or pull request', () => {
  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');
  const noSelection = /selects?\s+no\s+findings?|chooses?\s+to\s+create\s+nothing|selects?\s+none|chooses?\s+none/i;

  assert.match(protocol, noSelection, 'protocol must cover selecting no findings or choosing to create nothing');
  for (const [label, pattern] of [
    ['an SCM issue', /\bno\s+SCM\s+issue\b/i],
    ['a local specification', /\bno\s+local\s+specification\b/i],
    ['a commit', /\bno\s+commit\b/i],
    ['a push', /\bno\s+push\b/i],
    ['a pull request', /\bno\s+pull\s+request\b/i]
  ]) {
    assert.ok(
      cuesNear(protocol, noSelection, pattern, 600),
      `selecting no findings or choosing to create nothing must create ${label}`
    );
  }
  assert.match(
    protocol,
    /never\s+create[\s\S]{0,160}automatically/i,
    'protocol must never create SCM issues, specifications, commits, pushes, or pull requests automatically'
  );
});

test('AC11: sdw-verify relies on LLM reasoning and context management with no deterministic probe scripts, rigid report schema, CLI exit-code contract, or network credential dependency', () => {
  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');
  const skill = readRequired(SKILL_MD, 'sdw-verify Tier 1 entrypoint');

  const contractParagraph = protocol
    .split(/\r?\n\r?\n/)
    .find((paragraph) => /deterministic\s+probe\s+scripts?/i.test(paragraph));
  assert.ok(contractParagraph, 'protocol must explicitly disclaim mandatory deterministic probe scripts');
  assert.match(contractParagraph, /\b(?:no|without|never|not)\b/i, 'the deterministic probe script disclaimer must carry a negation');
  for (const [label, pattern] of [
    ['rigid report schema', /rigid\s+(?:JSON\s+)?report\s+schema/i],
    ['CLI exit-code contract', /CLI\s+exit[- ]code\s+contract/i],
    ['network credential dependency', /network\s+credential\s+dependency/i]
  ]) {
    assert.match(contractParagraph, pattern, `protocol must disclaim a ${label}`);
  }
  assert.match(protocol, /LLM[- ]driven|LLM\s+reasoning/i, 'skill must rely on LLM reasoning in a normal agent session');
  assert.match(protocol, /context[- ]heavy|context[- ]management|context\s+management/i, 'skill must rely on context management');

  const scriptsDir = path.join(SKILL_DIR, 'scripts');
  assert.ok(
    fs.existsSync(scriptsDir) && fs.statSync(scriptsDir).isDirectory(),
    'sdw-verify must ship a Tier 3 scripts/ directory placeholder'
  );
  const executableScripts = walkFiles(scriptsDir).filter((file) =>
    /\.(?:c?js|mjs|sh|ps1|py)$/i.test(file) || (fs.statSync(file).mode & 0o111) !== 0
  );
  assert.deepEqual(
    executableScripts.map((file) => path.relative(REPO_ROOT, file).split(path.sep).join('/')),
    [],
    'sdw-verify must ship no mandatory deterministic probe script under scripts/'
  );
  assert.doesNotMatch(
    `${skill}\n${protocol}`,
    /\bscripts\/[A-Za-z0-9_.-]+\.(?:cjs|js|mjs|sh)\b/i,
    'sdw-verify must not document a CLI script contract under scripts/'
  );
});

test('AC12: sdw-verify follows the three-tier standard with a <=120-line SKILL.md that announces load, reads version from package.json, references sdw-rules, and links the protocol', () => {
  const skill = readRequired(SKILL_MD, 'sdw-verify Tier 1 entrypoint');
  const block = parseFrontmatter(skill);

  assert.equal(frontmatterValue(block, 'name'), 'sdw-verify', 'SKILL.md frontmatter name must be sdw-verify');
  assert.ok(frontmatterValue(block, 'description'), 'SKILL.md frontmatter description is required');
  assert.ok(
    frontmatterList(block, 'invocation_names').includes('sdw-verify'),
    'SKILL.md invocation_names must include sdw-verify'
  );
  assert.match(skill, /^#\s+sdw-verify\s*$/m, 'SKILL.md must have the sdw-verify title');
  assert.ok(
    skill.includes('> When this skill is loaded, output "sdw-verify loaded."'),
    'SKILL.md must include the sdw-verify load announcement'
  );
  assert.match(skill, /read\s+`version`\s+from\s+`package\.json`/i, 'SKILL.md must read its version from package.json');
  assert.match(skill, /v<version>/, 'SKILL.md must render the version directive as v<version>');
  assert.doesNotMatch(skill, /\bv\d+\.\d+\.\d+\b/i, 'SKILL.md must not hardcode a version');
  assert.match(skill, /sdw-rules\/SKILL\.md/, 'SKILL.md must reference sdw-rules');
  assert.match(skill, /references\/verify_protocol\.md/, 'SKILL.md must link references/verify_protocol.md');

  const lineCount = skill.split(/\r?\n/).length;
  assert.ok(lineCount <= 120, `Tier 1 SKILL.md must be at most 120 lines, got ${lineCount}`);
  for (const forbidden of ['AGENTS.md', 'README.md', 'GLOSSARY.md', 'FEATURES.md']) {
    assert.ok(!skill.includes(forbidden), `SKILL.md must not reference repository-root harness document ${forbidden}`);
  }
  assert.ok(fs.existsSync(PROTOCOL_MD), 'Tier 2 references/verify_protocol.md must exist');
});

test('AC12: sdw-verify ships valid evals/evals.json and Tier 3 scripts placeholder accepted by repository validators', () => {
  const evalsFile = path.join(SKILL_DIR, 'evals', 'evals.json');
  const evals = JSON.parse(readRequired(evalsFile, 'sdw-verify eval metadata'));

  assert.equal(evals.skill_name, 'sdw-verify', 'evals.json skill_name must be sdw-verify');
  assert.ok(Array.isArray(evals.evals) && evals.evals.length >= 2, 'evals.json must declare at least two cases');
  assert.deepEqual(
    evals.evals.map((entry) => entry.id),
    Array.from({ length: evals.evals.length }, (_, index) => index + 1),
    'eval ids must run consecutively from 1'
  );
  for (const entry of evals.evals) {
    assert.ok(typeof entry.prompt === 'string' && entry.prompt.includes('sdw-verify'), `eval ${entry.id} prompt must include the sdw-verify invocation`);
    assert.ok(typeof entry.expected_output === 'string' && entry.expected_output.trim().length > 0, `eval ${entry.id} must declare expected_output`);
    assert.ok(Array.isArray(entry.assertions) && entry.assertions.length >= 3, `eval ${entry.id} must declare at least three assertions`);
    for (const assertion of entry.assertions) {
      assert.ok(typeof assertion === 'string' && assertion.trim().length > 0, `eval ${entry.id} assertions must be non-empty strings`);
    }
  }
  const allEvalText = JSON.stringify(evals);
  assert.match(allEvalText, /approv/i, 'evals must cover the plan approval gate');
  assert.match(allEvalText, /evidence/i, 'evals must cover evidence-backed reporting');
  assert.match(allEvalText, /report/i, 'evals must cover reporting');
  assert.match(allEvalText, /sdw-spec/i, 'evals must cover follow-up routing through sdw-spec');
  assert.match(
    allEvalText,
    /(?:none|no\s+findings?|create\s+nothing|no\s+follow[- ]?ups?|nothing\s+(?:is\s+)?created)/i,
    'evals must cover choosing no follow-up work'
  );
  assert.match(
    allEvalText,
    /(?:read[- ]?only|unchanged|without\s+(?:modifying|mutating)|no\s+(?:branch\s+)?(?:mutation|changes|edits)|not\s+mutat)/i,
    'evals must cover keeping the inspected branch unchanged'
  );

  const scriptsDir = path.join(SKILL_DIR, 'scripts');
  assert.ok(fs.existsSync(scriptsDir) && fs.statSync(scriptsDir).isDirectory(), 'Tier 3 scripts/ directory must exist');
  assert.ok(fs.existsSync(path.join(scriptsDir, '.gitkeep')), 'Tier 3 directory must contain only scripts/.gitkeep');

  const validateRes = runNodeScript(path.join(REPO_ROOT, 'scripts', 'validate_evals.cjs'));
  assert.equal(
    validateRes.status,
    0,
    `validate_evals.cjs must accept sdw-verify evals (exit ${validateRes.status}): ${validateRes.stdout}${validateRes.stderr}`
  );
  assert.match(validateRes.stdout, /Validated 18 eval files across 18 skills/);

  const verifyRes = runNodeScript(path.join(REPO_ROOT, 'scripts', 'verify_skills.cjs'), ['verify']);
  assert.equal(
    verifyRes.status,
    0,
    `verify_skills.cjs verify must pass for sdw-verify (exit ${verifyRes.status}): ${verifyRes.stdout}${verifyRes.stderr}`
  );
  assert.match(verifyRes.stdout, /Audited 18 skill\(s\) under skills\//);
  assert.match(verifyRes.stdout, /\+ sdw-verify\b/);
  assert.match(verifyRes.stdout, /18 eval files across 18 skills/);
  assert.match(verifyRes.stdout, /PASS:/);
});

test('AC13: sdw-verify is registered in sdw-router and sdw-doctor', () => {
  const routerScript = path.join(REPO_ROOT, 'skills', 'sdw-router', 'scripts', 'sdw_router.cjs');
  const explicitRes = runNodeScript(routerScript, [
    'route',
    '/sdw-verify .sdw/specs/00378-us-378-feat-sdw-verify-ad-hoc-skill-to.md',
    '--json'
  ]);
  assert.equal(
    explicitRes.status,
    0,
    `sdw-router must route an explicit sdw-verify invocation to the readable skill (exit ${explicitRes.status}): ${explicitRes.stdout}${explicitRes.stderr}`
  );
  const explicitRoute = JSON.parse(explicitRes.stdout);
  assert.equal(explicitRoute.matched, true, 'explicit sdw-verify invocation must match');
  assert.equal(explicitRoute.targetSkill, 'sdw-verify', 'explicit sdw-verify invocation must route to sdw-verify');
  assert.ok(!explicitRoute.hasError, `explicit sdw-verify route must not report an error: ${explicitRoute.error || ''}`);

  const intentRes = runNodeScript(routerScript, ['route', 'adversarial verification', '--json']);
  assert.equal(
    intentRes.status,
    0,
    `sdw-router must route manual verification intent to the readable skill (exit ${intentRes.status}): ${intentRes.stdout}${intentRes.stderr}`
  );
  const intentRoute = JSON.parse(intentRes.stdout);
  assert.equal(intentRoute.targetSkill, 'sdw-verify', 'manual verification intent must route to sdw-verify');
  assert.ok(!intentRoute.hasError, `manual verification intent route must not report an error: ${intentRoute.error || ''}`);

  const guardedRoutes = [
    { prompt: 'implement spec 123 and verify implementation', expected: ['sdw-run'] },
    { prompt: 'review code changes and verify implementation', expected: ['sdw-code-review'] },
    { prompt: 'implement .sdw/specs/00378-us-378-feat-sdw-verify-ad-hoc-skill-to.md', expected: ['sdw-run', 'sdw-spec'] },
    { prompt: 'inspect .sdw/specs/00378-us-378-feat-sdw-verify-ad-hoc-skill-to.md', expected: ['sdw-run', 'sdw-spec'] }
  ];
  for (const { prompt, expected } of guardedRoutes) {
    const guardedRes = runNodeScript(routerScript, ['route', prompt, '--json']);
    assert.equal(
      guardedRes.status,
      0,
      `sdw-router must route "${prompt}" (exit ${guardedRes.status}): ${guardedRes.stdout}${guardedRes.stderr}`
    );
    const guardedRoute = JSON.parse(guardedRes.stdout);
    assert.equal(guardedRoute.matched, true, `prompt must match: "${prompt}"`);
    assert.ok(
      expected.includes(guardedRoute.targetSkill),
      `"${prompt}" must route to ${expected.join(' or ')}, got ${guardedRoute.targetSkill}`
    );
  }

  const documentedVerifyPrompts = [
    'sdw-verify spec 00378',
    'adversarial verification of spec 00378',
    'verify implementation of spec 00378',
    'verify implementation of spec 00378: check whether each criterion is implemented and actually works',
    'verify implementation of spec 00378 and run spec tests for each criterion',
    'manual verification of spec 00378',
    'verification plan for spec 00378',
    'verify current branch against spec 00378',
    'verify current branch against spec implement-auth',
    'verify implementation of spec 00378-review-skill',
    'verify implementation of .sdw/specs/00378-us-378-feat-sdw-verify-ad-hoc-skill-to.md',
    'verify implementation of .sdw/specs/00378-code-review-skill.md',
    'verify implementation of spec 00378-orchestration-skill'
  ];
  for (const prompt of documentedVerifyPrompts) {
    const verifyRes = runNodeScript(routerScript, ['route', prompt, '--json']);
    assert.equal(
      verifyRes.status,
      0,
      `sdw-router must route "${prompt}" (exit ${verifyRes.status}): ${verifyRes.stdout}${verifyRes.stderr}`
    );
    const verifyRoute = JSON.parse(verifyRes.stdout);
    assert.equal(verifyRoute.targetSkill, 'sdw-verify', `documented trigger "${prompt}" must route to sdw-verify`);
    assert.ok(!verifyRoute.hasError, `documented trigger "${prompt}" must not report an error: ${verifyRoute.error || ''}`);
  }

  const routerSkill = readRequired(path.join(REPO_ROOT, 'skills', 'sdw-router', 'SKILL.md'), 'sdw-router SKILL.md');
  const routingTable = readRequired(
    path.join(REPO_ROOT, 'skills', 'sdw-router', 'references', 'routing_table.md'),
    'sdw-router routing table'
  );
  assert.match(routerSkill, /sdw-verify/, 'sdw-router SKILL.md must register sdw-verify');
  assert.match(routingTable, /\/sdw-verify/, 'sdw-router routing table must name the explicit sdw-verify invocation');

  const doctorScript = path.join(REPO_ROOT, 'skills', 'sdw-doctor', 'scripts', 'sdw_doctor.cjs');
  const sdwDoctor = require(doctorScript);
  assert.equal(sdwDoctor.EXPECTED_SKILLS.includes('sdw-verify'), true, 'sdw-doctor EXPECTED_SKILLS must include sdw-verify');
  assert.equal(sdwDoctor.EXPECTED_SKILLS.length, 18, `sdw-doctor must expect 18 skills, found ${sdwDoctor.EXPECTED_SKILLS.length}`);

  const report = sdwDoctor.runDoctor({ root: REPO_ROOT, homeDir: null });
  assert.equal(report.presentSkills.includes('sdw-verify'), true, 'sdw-doctor must detect the installed sdw-verify skill');
  assert.equal(report.presentSkills.length, 18, `sdw-doctor must detect 18 present skills, found ${report.presentSkills.length}`);
  const skillErrors = report.findings.filter(
    (entry) => entry.level === 'error' && String(entry.code || '').startsWith('skill-')
  );
  assert.deepEqual(
    skillErrors,
    [],
    `sdw-doctor must report zero skill-* errors, got: ${JSON.stringify(skillErrors)}`
  );
  const checksDoc = readRequired(path.join(REPO_ROOT, 'skills', 'sdw-doctor', 'references', 'checks.md'), 'sdw-doctor checks.md');
  assert.match(checksDoc, /sdw-verify/, 'sdw-doctor checks reference must document sdw-verify');
  for (const expectedSkill of sdwDoctor.EXPECTED_SKILLS) {
    assert.match(
      checksDoc,
      new RegExp(`\\b${expectedSkill}\\b`),
      `sdw-doctor checks reference must document expected skill ${expectedSkill}`
    );
  }

  const doctorRes = runNodeScript(doctorScript, ['check']);
  assert.equal(
    doctorRes.status,
    0,
    `sdw-doctor check must pass with sdw-verify installed (exit ${doctorRes.status}): ${doctorRes.stdout}${doctorRes.stderr}`
  );
  assert.match(doctorRes.stdout, /Skills:\s+18\/18 present/);
});

test('AC13: sdw-verify is documented in README, FEATURES, GLOSSARY, AGENTS, docs/llms.txt, and docs/index.html with regenerated site data', () => {
  const manualVerify = /(?:ad[- ]?hoc|manual)[^\n]{0,120}verif|verif[^\n]{0,120}(?:ad[- ]?hoc|manual)/i;

  const readme = readRequired(path.join(REPO_ROOT, 'README.md'), 'README.md');
  assert.match(readme, /sdw-verify/, 'README.md must document sdw-verify');
  assert.ok(cuesNear(readme, /sdw-verify/, manualVerify, 600), 'README.md must document manual/ad-hoc verification for sdw-verify');
  assert.match(readme, /\b18\b[^\n]{0,30}sdw-\*/i, 'README.md must state 18 sdw-* skills');
  assert.match(readme, /\b19\b[^\n]{0,40}discoverable/i, 'README.md must state 19 discoverable skills');
  assert.doesNotMatch(readme, /\b17\s+(?:`?sdw-\*`?\s+)?skills\b/i, 'README.md must not keep stale 17-skill counts');
  assert.match(readme, /--skill sdw-verify\b/, 'README.md install commands must include sdw-verify');
  assert.match(readme, /\|\s*`sdw-verify`\s*\|/, 'README.md skill table must include an sdw-verify row');
  assert.match(readme, /(?:├──|└──)\s*sdw-verify\//, 'README.md directory tree must list sdw-verify');

  const features = readRequired(path.join(REPO_ROOT, 'FEATURES.md'), 'FEATURES.md');
  assert.match(features, /sdw-verify/, 'FEATURES.md must document sdw-verify');
  assert.ok(cuesNear(features, /sdw-verify/, manualVerify, 800), 'FEATURES.md must document manual/ad-hoc verification for sdw-verify');

  const glossary = readRequired(path.join(REPO_ROOT, 'GLOSSARY.md'), 'GLOSSARY.md');
  assert.match(glossary, /sdw-verify/, 'GLOSSARY.md must define sdw-verify vocabulary');
  assert.ok(cuesNear(glossary, /sdw-verify/, manualVerify, 600), 'GLOSSARY.md must define manual/ad-hoc verification for sdw-verify');

  const agents = readRequired(path.join(REPO_ROOT, 'AGENTS.md'), 'AGENTS.md');
  assert.match(agents, /sdw-verify/, 'AGENTS.md must document the sdw-verify manual route');
  assert.ok(cuesNear(agents, /sdw-verify/, manualVerify, 600), 'AGENTS.md must document manual/ad-hoc verification routing to sdw-verify');

  const llms = readRequired(path.join(REPO_ROOT, 'docs', 'llms.txt'), 'docs/llms.txt');
  assert.match(llms, /\b18\b[^\n]{0,30}sdw-\*/i, 'docs/llms.txt must state 18 sdw-* skills');
  assert.match(llms, /\b19\b[^\n]{0,40}discoverable/i, 'docs/llms.txt must state 19 discoverable skills');
  assert.match(llms, /\/sdw-verify\b/, 'docs/llms.txt must document the /sdw-verify invocation');

  const index = readRequired(path.join(REPO_ROOT, 'docs', 'index.html'), 'docs/index.html');
  assert.match(index, /\b18\s+skills/i, 'docs/index.html must show 18 skills');
  assert.match(index, /\b19\s+discoverable\s+skills/i, 'docs/index.html must show 19 discoverable skills');
  assert.doesNotMatch(
    index,
    /\b17\s+(?:<code>sdw-\*<\/code>\s+|`?sdw-\*`?\s+)?skills\b/i,
    'docs/index.html must not keep stale 17-skill counts'
  );
  assert.match(index, /data-name="sdw-verify"\s+data-group="Quality"/, 'docs/index.html must render the sdw-verify catalog card under Quality');
  assert.ok(cuesNear(index, /sdw-verify/, manualVerify, 600), 'docs/index.html must describe manual/ad-hoc verification for sdw-verify');

  const islandMatch = index.match(/<script[^>]*type=["']application\/json["'][^>]*\bid=["']skills-data["'][^>]*>([\s\S]*?)<\/script>/i)
    || index.match(/<script[^>]*\bid=["']skills-data["'][^>]*>([\s\S]*?)<\/script>/i);
  assert.ok(islandMatch, 'docs/index.html must contain the skills-data island');
  const island = JSON.parse(islandMatch[1]);
  assert.equal(Object.keys(island).length, 18, `skills-data island must embed 18 skills, found ${Object.keys(island).length}`);
  const skill = readRequired(SKILL_MD, 'sdw-verify Tier 1 entrypoint');
  assert.equal(island['sdw-verify'], skill, 'skills-data island must embed skills/sdw-verify/SKILL.md verbatim');

  const buildSite = readRequired(path.join(REPO_ROOT, 'scripts', 'build-site.cjs'), 'scripts/build-site.cjs');
  assert.match(
    buildSite,
    /\['Quality',\s*\[[^\]]*'sdw-verify'[^\]]*\]\]/,
    'scripts/build-site.cjs must place sdw-verify under Quality'
  );
});
