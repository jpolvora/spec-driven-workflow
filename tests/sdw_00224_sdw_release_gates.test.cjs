'use strict';

// Spec 00224 Task 2 (AC4-AC6): failing-first tests for merge/release gates in
// .agents/skills/sdw-release/SKILL.md (stop-and-report, forbidden flags and
// bypasses, zero unowned work loss, surgical release-only commits) and for
// scope isolation (no changes under skills/, scripts/,
// .github/workflows/release.yml, or site skill-catalog data, with existing
// product skill validation checks green). AC1-AC3 are pinned by
// tests/sdw_00224_sdw_release.test.cjs and are not re-asserted here.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const REPO_ROOT = path.resolve(__dirname, '..');
const SKILL_DIR = path.join(REPO_ROOT, '.agents', 'skills', 'sdw-release');
const SKILL_PATH = path.join(SKILL_DIR, 'SKILL.md');
const AGENTS_PATH = path.join(REPO_ROOT, 'AGENTS.md');
const RELEASE_WORKFLOW_PATH = path.join(REPO_ROOT, '.github', 'workflows', 'release.yml');

function readSkill() {
  assert.ok(
    fs.existsSync(SKILL_PATH),
    'expected repository-local skill at .agents/skills/sdw-release/SKILL.md'
  );
  return fs.readFileSync(SKILL_PATH, 'utf8');
}

function cleanEnv() {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  return env;
}

const PROHIBITION = /(never|do not|must not|shall not|forbid\w*|prohibit\w*|strictly forbidden|forbidden|not permitted)/i;

// Every occurrence of `pattern` must exist at least once and sit in a
// prohibition context (a "never pass X" style sentence), never as an
// instruction to use the token.
function assertEveryOccurrenceProhibited(skill, pattern, label) {
  const flags = pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`;
  const re = new RegExp(pattern.source, flags);
  const matches = [...skill.matchAll(re)];
  assert.ok(matches.length > 0, `sdw-release must mention ${label} at least once (in a prohibition)`);
  for (const m of matches) {
    const window = skill.slice(Math.max(0, m.index - 240), m.index + m[0].length + 80);
    assert.match(
      window,
      PROHIBITION,
      `every mention of ${label} must be forbidden, got context: ${JSON.stringify(window)}`
    );
  }
  return matches;
}

// --- AC4: stop and report on blocking conditions, without merging/tagging ---

const BLOCKERS = [
  ['a required check failing', /(?:required checks?|checks?)[^\n.]{0,80}\b(?:fail\w*|failing|red|not pass\w*|unresolved)\b|\b(?:fail\w*|failing)\b[^\n.]{0,80}(?:required checks?|checks?)/i],
  ['an unresolved review thread remaining', /unresolved[^\n.]{0,60}(?:review threads?|threads?)|(?:review threads?|threads?)[^\n.]{0,60}(?:remain\w*|unresolved|still open|not zero)/i],
  ['the merge being refused', /(?:merge|merging)[^\n.]{0,80}\b(?:refused|rejected|fails?|failure)\b|\b(?:refused|rejected)\b[^\n.]{0,80}\bmerge\b/i],
  ['the release workflow failing', /release workflow[^\n.]{0,80}\b(?:fail\w*|failure|red)\b|\b(?:fail\w*|failure)\b[^\n.]{0,80}release workflow/i]
];

test('AC4: every blocking condition is named and tied to stop-and-report in its immediate context', () => {
  const skill = readSkill();
  for (const [label, pattern] of BLOCKERS) {
    const m = skill.match(pattern);
    assert.ok(m, `sdw-release must name the blocking condition: ${label} (expected ${pattern})`);
    const window = skill.slice(Math.max(0, m.index - 300), m.index + m[0].length + 500);
    assert.match(window, /\bstop\w*\b/i, `sdw-release must stop on ${label}; context: ${JSON.stringify(window)}`);
    assert.match(window, /\breport\w*\b/i, `sdw-release must report ${label}; context: ${JSON.stringify(window)}`);
  }
});

test('AC4: stop-and-report names the blocking condition and forbids merging or tagging', () => {
  const skill = readSkill();
  assert.match(
    skill,
    /(?:stop\w*[^\n.]{0,120}report\w*[^\n.]{0,120}(?:blocking|condition|failed|failure|reason|gate|check|thread|workflow)|report\w*[^\n.]{0,120}stop\w*)/i,
    'sdw-release must instruct: stop and report the blocking condition'
  );
  assert.match(
    skill,
    /(?:without|do not|must not|never)[^\n.]{0,60}\bmerg(?:e|ing)\b/i,
    'sdw-release must forbid merging when a blocking condition occurs (without merging / do not merge)'
  );
  assert.match(
    skill,
    /(?:without|do not|must not|never)[^\n.]{0,60}\btag(?:ging)?\b/i,
    'sdw-release must forbid tagging when a blocking condition occurs (without tagging / do not tag)'
  );
});

test('AC4: the merge instruction is gated on green required checks and zero unresolved threads, before any tag', () => {
  const skill = readSkill();
  const mergeIdx = skill.search(/gh\s+pr\s+merge\b/);
  assert.notEqual(mergeIdx, -1, 'sdw-release must contain a gh pr merge instruction');
  const beforeMerge = skill.slice(Math.max(0, mergeIdx - 1000), mergeIdx);
  assert.match(
    beforeMerge,
    /(?:required checks?|all checks?|checks?)[^\n]{0,100}(?:pass\w*|green|success\w*)/i,
    'the merge must be gated on required checks passing immediately before it'
  );
  assert.match(
    beforeMerge,
    /unresolved[^\n]{0,80}(?:zero|none|0)\b|zero[^\n]{0,60}unresolved/i,
    'the merge must be gated on zero unresolved review threads immediately before it'
  );
  const tagIdx = skill.search(/git\s+tag\b/);
  assert.notEqual(tagIdx, -1, 'sdw-release must contain a git tag instruction');
  assert.ok(tagIdx > mergeIdx, 'the tag must follow the merge (tag precedes merge would publish without a merge)');
  assert.doesNotMatch(
    skill,
    /(?:merge|tag)\w*[^\n.]{0,80}(?:regardless|even if[^\n.]{0,60}fail\w*|anyway)/i,
    'sdw-release must never merge or tag regardless of a failed gate'
  );
});

test('AC4: late-stage failures (merge refused, release workflow) also stop and report, and a retry creates no duplicate PR or tag (named consumer .github/workflows/release.yml)', () => {
  const skill = readSkill();
  assert.ok(fs.existsSync(RELEASE_WORKFLOW_PATH), 'expected .github/workflows/release.yml to exist as the named release consumer');
  const workflow = fs.readFileSync(RELEASE_WORKFLOW_PATH, 'utf8');
  assert.match(workflow, /v\*.*\*/, 'release.yml must trigger on pushed v*.*.* tags (the tag the skill pushes)');
  assert.match(
    skill,
    /release workflow/i,
    'sdw-release must name the release workflow whose failure stops the run'
  );
  const workflowFail = skill.match(/release workflow[^\n.]{0,80}\b(?:fail\w*|failure|red)\b|\b(?:fail\w*|failure)\b[^\n.]{0,80}release workflow/i);
  assert.ok(workflowFail, 'sdw-release must name the release workflow failing as a blocking condition');
  const window = skill.slice(Math.max(0, workflowFail.index - 300), workflowFail.index + workflowFail[0].length + 500);
  assert.match(window, /\bstop\w*\b/i, 'a failed release workflow (failure after success: merge and tag already done) must still stop the run');
  assert.match(window, /\breport\w*\b/i, 'a failed release workflow must be reported, not silently ignored');

  assert.match(skill, /\b(?:retry|resume|re-?run)\w*\b/i, 'sdw-release must describe retrying/resuming after a stop');
  assert.match(
    skill,
    /(?:without|no|never|avoid\w*)[^\n.]{0,80}duplicate[^\n.]{0,80}(?:pull request|\bpr\b|tag)|duplicate[^\n.]{0,80}(?:pull request|\bpr\b|tag)[^\n.]{0,80}(?:without|never)/i,
    'a retry after a stop must not create a duplicate pull request or tag'
  );
});

// --- AC5: forbidden flags/bypasses, zero unowned work loss, surgical commits ---

test('AC5: --admin, --force, and --delete-branch are forbidden (derived from AGENTS.md Never-pass rule, an outside-spec producer)', () => {
  const skill = readSkill();
  const agents = fs.readFileSync(AGENTS_PATH, 'utf8');
  const neverPass = agents.match(/Never pass ([^\n]+)/);
  assert.ok(neverPass, 'AGENTS.md must contain the Never-pass rule naming forbidden gh flags');
  const agentsTokens = [...neverPass[1].matchAll(/--[a-z][a-z-]*/g)].map((m) => m[0]);
  assert.deepEqual(
    [...new Set(agentsTokens)].sort(),
    ['--admin', '--delete-branch', '--force'],
    'AGENTS.md Never-pass rule must name exactly --admin, --delete-branch, --force as the outside-spec source'
  );
  for (const token of ['--admin', '--force', '--delete-branch']) {
    assertEveryOccurrenceProhibited(skill, new RegExp(token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), token);
  }
});

test('AC5: history rewrites are forbidden and never instructed', () => {
  const skill = readSkill();
  const destructive = [
    ['git reset --hard', /git\s+reset\s+--hard\b/i],
    ['git clean -fd', /git\s+clean\s+-[a-z]*f[a-z]*d[a-z]*\b/i],
    ['force-push', /force[-\s]?push\w*\b|git\s+push\b[^\n]{0,40}--force\b/i],
    ['history rewrite', /history\s+rewrites?\b/i]
  ];
  let prohibitedMention = false;
  for (const [label, pattern] of destructive) {
    const matches = [...skill.matchAll(new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`))];
    for (const m of matches) {
      const window = skill.slice(Math.max(0, m.index - 240), m.index + m[0].length + 80);
      assert.match(window, PROHIBITION, `every mention of ${label} must be forbidden, got context: ${JSON.stringify(window)}`);
      prohibitedMention = true;
    }
  }
  assert.ok(
    prohibitedMention,
    'sdw-release must forbid history rewrites (history rewrite, git reset --hard, git clean -fd, or force-push) at least once'
  );
});

test('AC5: bypassing failed gates is forbidden', () => {
  const skill = readSkill();
  assert.match(
    skill,
    /(?:never|do not|must not|forbid\w*|prohibit\w*)[^\n.]{0,120}(?:bypass\w*|skip\w*|ignore\w*)[^\n.]{0,120}(?:gate|check|required|fail\w*|thread)|(?:bypass\w*)[^\n.]{0,80}(?:gate|check)[^\n.]{0,80}(?:forbidden|never|prohibit\w*)/i,
    'sdw-release must forbid bypassing/skipping/ignoring a failed gate or check'
  );
  assert.doesNotMatch(
    skill,
    /(?:admin\s+merge|merge\s+with\s+--admin|bypass\w*\s+(?:the\s+)?(?:checks?|gates?)\s+to\s+merge)/i,
    'sdw-release must not instruct an admin/bypass merge around failed gates'
  );
});

test('AC5: zero unowned work loss and surgical release-only commits are preserved, with no stage-everything instruction', () => {
  const skill = readSkill();
  assert.match(
    skill,
    /zero unowned work loss|(?:never|do not|must not) discard[^\n.]{0,100}unowned|preserve[^\n.]{0,100}unowned/i,
    'sdw-release must preserve zero unowned work loss (never discard unowned changes)'
  );
  assert.match(
    skill,
    /(?:stage|commit)\w*[^\n.]{0,120}\bonly\b[^\n.]{0,120}(?:release|owned|created or modified)/i,
    'sdw-release must stage/commit only release-owned files'
  );
  assert.match(
    skill,
    /(?:surgical|release-only)[^\n.]{0,60}\bcommits?\b|\bcommits?\b[^\n.]{0,60}(?:surgical|release-only)/i,
    'sdw-release must keep commits surgical and release-only'
  );
  assert.doesNotMatch(
    skill,
    /git\s+add\s+(?:\.|-\s*A|--all\b|-A\b)/,
    'sdw-release must not instruct staging everything (git add . / -A / --all), which would sweep in unowned work'
  );
});

// --- AC6: scope isolation and green product validation ---

test('AC6: no new untracked files under skills/, scripts/, .github/workflows/release.yml, or site skill-catalog data', () => {
  // Hermetic: pre-existing tracked modifications under protected paths are
  // active uncommitted work owned by other runs (e.g. a review fix awaiting
  // fix-finish commit) and must not fail this release-skill test. Only new
  // untracked (`??`) files under protected paths are refused, because the
  // release skill is repository-local harness content only and must not
  // create new product-skill, script, workflow, or site-catalog files.
  const result = spawnSync(
    'git',
    [
      '-C', REPO_ROOT, 'status', '--porcelain', '--untracked-files=all', '--',
      'skills', 'scripts', '.github/workflows/release.yml', 'docs/index.html'
    ],
    { encoding: 'utf8', env: cleanEnv() }
  );
  assert.equal(result.status, 0, `git status on protected paths must exit 0, stderr: ${result.stderr}`);
  const untracked = result.stdout.split(/\r?\n/).filter((line) => line.startsWith('??'));
  assert.deepEqual(
    untracked,
    [],
    'no new untracked files under protected paths; pre-existing tracked modifications are active uncommitted work and are allowed, new protected-path files are refused'
  );
  assert.equal(
    fs.existsSync(path.join(REPO_ROOT, 'skills', 'sdw-release')),
    false,
    'sdw-release must not be added under skills/ (exact fallback: skills/sdw-release absent)'
  );
});

test('AC6: existing product skill validation checks remain green', () => {
  const checks = [
    ['node skills/sdw-rules/scripts/sdw_rules.cjs doctor', ['skills/sdw-rules/scripts/sdw_rules.cjs', 'doctor'], null],
    ['node scripts/verify_skills.cjs verify', ['scripts/verify_skills.cjs', 'verify'], null]
  ];
  for (const [label, args, stdoutPattern] of checks) {
    const result = spawnSync(process.execPath, args, {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      env: cleanEnv(),
      timeout: 120000
    });
    assert.equal(
      result.status,
      0,
      `${label} must exit 0; stdout: ${result.stdout}\nstderr: ${result.stderr}`
    );
    if (stdoutPattern) {
      assert.match(result.stdout, stdoutPattern, `${label} must report valid: true`);
    }
  }

  // Validate the repository config without depending on host SCM credentials:
  // copy the config into a temp project with scmProvider "none" so the check
  // stays deterministic in CI where the SCM CLI is unauthenticated.
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00224-config-'));
  try {
    const tmpSdw = path.join(tmpRoot, '.sdw');
    fs.mkdirSync(path.join(tmpSdw, 'specs'), { recursive: true });
    fs.copyFileSync(
      path.join(REPO_ROOT, '.sdw', 'config.schema.json'),
      path.join(tmpSdw, 'config.schema.json')
    );
    fs.copyFileSync(
      path.join(REPO_ROOT, '.sdw', 'directory-structure.md'),
      path.join(tmpSdw, 'directory-structure.md')
    );
    const config = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, '.sdw', 'config.json'), 'utf8'));
    config.scmProvider = 'none';
    fs.writeFileSync(path.join(tmpSdw, 'config.json'), JSON.stringify(config, null, 2), 'utf8');

    const label = 'node skills/sdw-config/scripts/sdw_config.cjs check --root <tmp> --skills-root skills --json';
    const result = spawnSync(process.execPath, [
      'skills/sdw-config/scripts/sdw_config.cjs',
      'check',
      '--root',
      tmpRoot,
      '--skills-root',
      path.join(REPO_ROOT, 'skills'),
      '--json'
    ], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      env: cleanEnv(),
      timeout: 120000
    });
    assert.equal(
      result.status,
      0,
      `${label} must exit 0; stdout: ${result.stdout}\nstderr: ${result.stderr}`
    );
    assert.match(result.stdout, /"valid":\s*true/, `${label} must report valid: true`);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});
