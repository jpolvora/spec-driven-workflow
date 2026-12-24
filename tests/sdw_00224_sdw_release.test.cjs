'use strict';

// Spec 00224 Task 1 (AC1-AC3): failing-first tests for the repository-local
// sdw-release skill at .agents/skills/sdw-release/SKILL.md and its AGENTS.md
// autoload / /sdw-release routing. AC4-AC6 are owned by other tasks.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const REPO_ROOT = path.resolve(__dirname, '..');
const SKILL_DIR = path.join(REPO_ROOT, '.agents', 'skills', 'sdw-release');
const SKILL_PATH = path.join(SKILL_DIR, 'SKILL.md');
const AGENTS_PATH = path.join(REPO_ROOT, 'AGENTS.md');
const RELEASE_WORKFLOW_PATH = path.join(REPO_ROOT, '.github', 'workflows', 'release.yml');

function readSkill() {
  assert.ok(
    fs.existsSync(SKILL_PATH),
    `expected repository-local skill at .agents/skills/sdw-release/SKILL.md`
  );
  return fs.readFileSync(SKILL_PATH, 'utf8');
}

function walk(dir) {
  const entries = [];
  if (!fs.existsSync(dir)) return entries;
  for (const dirent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, dirent.name);
    const rel = path.relative(SKILL_DIR, full).split(path.sep).join('/');
    entries.push({ rel, dirent, full });
    if (dirent.isDirectory()) entries.push(...walk(full));
  }
  return entries;
}

test('AC1: .agents/skills/sdw-release/SKILL.md exists as a skill with frontmatter, banner, and package.json version directive', () => {
  const skill = readSkill();

  const frontmatter = skill.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  assert.ok(frontmatter, 'SKILL.md must open with YAML frontmatter delimited by --- lines');
  const fm = frontmatter[1];
  assert.match(fm, /^name:\s*sdw-release\s*$/m, 'frontmatter must declare exactly "name: sdw-release"');
  const descriptionLine = fm.split(/\r?\n/).find((line) => /^description:/.test(line));
  assert.ok(descriptionLine, 'frontmatter must declare a description');
  assert.match(
    descriptionLine,
    /^description:\s*\S.*$/,
    `frontmatter description must be a non-empty single line, got: ${descriptionLine}`
  );
  assert.ok(!/^description:\s*[>|]/.test(descriptionLine), 'frontmatter description must be single-line, not a folded/block scalar');
  assert.match(fm, /^invocation_names:/m, 'frontmatter must declare invocation_names');
  assert.match(fm, /^\s*-\s*sdw-release\s*$/m, 'invocation_names must include "sdw-release"');
  assert.match(fm, /^\s*-\s*\/sdw-release\s*$/m, 'invocation_names must include "/sdw-release"');

  assert.ok(
    skill.includes('> When this skill is loaded, output "sdw-release loaded."'),
    'SKILL.md must include the load banner: > When this skill is loaded, output "sdw-release loaded."'
  );
  assert.match(skill, /package\.json/, 'SKILL.md version directive must read the version from package.json');
  assert.ok(skill.includes('v<version>'), 'SKILL.md must render the version as v<version> read from package.json');
  assert.doesNotMatch(fm, /^version:\s*v?\d+\.\d+\.\d+/m, 'frontmatter must not hardcode a version number');
});

test('AC1: sdw-release skill is instructions-only with no script, executable, or non-Markdown file', () => {
  assert.ok(
    fs.existsSync(SKILL_DIR),
    'expected .agents/skills/sdw-release/ directory to exist'
  );
  const entries = walk(SKILL_DIR);

  assert.equal(
    fs.existsSync(path.join(SKILL_DIR, 'scripts')),
    false,
    '.agents/skills/sdw-release/ must not contain a scripts/ directory'
  );

  const scriptExtensions = new Set(['.cjs', '.mjs', '.js', '.ts', '.tsx', '.sh', '.bash', '.zsh', '.py', '.rb', '.pl', '.ps1', '.psm1', '.bat', '.cmd', '.exe', '.dll', '.so', '.dylib', '.bin']);
  const scriptFiles = entries
    .filter((e) => !e.dirent.isDirectory() && scriptExtensions.has(path.extname(e.rel).toLowerCase()))
    .map((e) => e.rel)
    .sort();
  assert.deepEqual(scriptFiles, [], `sdw-release must add no script or binary files, found: ${scriptFiles.join(', ')}`);

  const nonMarkdown = entries
    .filter((e) => !e.dirent.isDirectory() && !e.rel.toLowerCase().endsWith('.md'))
    .map((e) => e.rel)
    .sort();
  assert.deepEqual(nonMarkdown, [], `sdw-release must be instructions-only (Markdown only), found non-Markdown: ${nonMarkdown.join(', ')}`);

  const executables = entries
    .filter((e) => !e.dirent.isDirectory() && (fs.statSync(e.full).mode & 0o111) !== 0)
    .map((e) => e.rel)
    .sort();
  assert.deepEqual(executables, [], `sdw-release must add no executable files, found executable: ${executables.join(', ')}`);
});

test('AC2: sdw-release instructions cover every stage of the release sequence', () => {
  const skill = readSkill();
  const stages = [
    ['bumping the version', /(?:npm\s+version\b|bump(?:ing)?\s+(?:the\s+)?version)/i],
    ['committing', /\bcommit\b/i],
    ['opening the develop-to-master promotion pull request', /gh\s+pr\s+create\b/i],
    ['develop to master promotion direction', /(?:promotion[^\n]{0,80}master|develop[^\n]{0,80}master|master[^\n]{0,80}develop)/i],
    ['converging required checks', /(?:gh\s+pr\s+checks\b|required checks)/i],
    ['converging review threads', /(?:review threads|unresolved threads)/i],
    ['merging the promotion pull request', /gh\s+pr\s+merge\b/i],
    ['normal merge flag', /--merge\b/],
    ['tagging v<version>', /(?:git\s+tag\b[^\n]{0,80}v<version>|tag[^\n]{0,80}v<version>)/i],
    ['watching the release workflow', /(?:gh\s+run\s+watch\b|watch[^\n]{0,80}release workflow|release workflow[^\n]{0,80}watch)/i],
    ['verifying the GitHub Release', /gh\s+release\s+view\b[^\n]{0,80}v<version>/i],
    ['returning to develop', /(?:return|switch|checkout)[^\n]{0,80}develop/i]
  ];

  for (const [label, pattern] of stages) {
    assert.match(skill, pattern, `sdw-release instructions must cover ${label}: expected ${pattern}`);
  }
});

test('AC2: sdw-release stages appear in the required sequence order', () => {
  const skill = readSkill();
  const orderedAnchors = [
    ['bump the version', /npm\s+version\b|bump(?:ing)?\s+(?:the\s+)?version/i],
    ['commit the bump', /chore\(release\)[^\n]{0,80}bump version|git\s+commit\b|\bcommit\b/i],
    ['open the promotion pull request', /gh\s+pr\s+create\b/i],
    ['watch required checks', /gh\s+pr\s+checks\b|required checks/i],
    ['converge review threads', /review threads|unresolved threads/i],
    ['merge the pull request', /gh\s+pr\s+merge\b/i],
    ['create the v<version> tag', /git\s+tag\b/i],
    ['watch the release workflow', /gh\s+run\s+watch\b|watch[^\n]{0,80}release workflow/i],
    ['verify the GitHub Release', /gh\s+release\s+view\b/i],
    ['return to develop', /(?:return|switch|checkout)[^\n]{0,80}develop/i]
  ];

  let cursor = 0;
  for (const [label, pattern] of orderedAnchors) {
    const rest = skill.slice(cursor);
    const idx = rest.search(pattern);
    assert.notEqual(
      idx,
      -1,
      `sdw-release instructions must ${label} after the previous release stage (searched from index ${cursor}); expected ${pattern}`
    );
    cursor += idx;
  }
});

test('AC2: sdw-release tag and GitHub Release stages match the release workflow trigger (named consumer .github/workflows/release.yml)', () => {
  const skill = readSkill();
  assert.ok(fs.existsSync(RELEASE_WORKFLOW_PATH), 'expected .github/workflows/release.yml to exist as the named release consumer');
  const workflow = fs.readFileSync(RELEASE_WORKFLOW_PATH, 'utf8');

  // The workflow publishes a GitHub Release only from pushed v*.*.* tags, so
  // the skill's tag/verify stages must name that exact v<version> contract.
  assert.match(workflow, /'v\*.*\*'|v\*.*\*/, 'release.yml must trigger on pushed v*.*.* tags');
  assert.match(workflow, /gh\s+release\s+create\b/, 'release.yml must publish the GitHub Release via gh release create');
  assert.ok(skill.includes('v<version>'), 'sdw-release must name the v<version> tag that triggers release.yml');
  assert.match(skill, /gh\s+release\s+view\b[^\n]{0,80}v<version>/i, 'sdw-release must verify gh release view v<version>, the release release.yml creates');
  assert.match(skill, /release workflow|release\.yml/i, 'sdw-release must name the release workflow it watches after tagging');
});

function section(text, fromHeading, toHeading) {
  const start = text.search(fromHeading);
  assert.notEqual(start, -1, `AGENTS.md must contain section heading matching ${fromHeading}`);
  const rest = text.slice(start);
  const end = toHeading ? rest.slice(1).search(toHeading) : -1;
  return end === -1 ? rest : rest.slice(0, end + 1);
}

test('AC3: AGENTS.md autoloads @.agents/skills/sdw-release/SKILL.md in section 5 and routes /sdw-release in section 6', () => {
  assert.ok(fs.existsSync(AGENTS_PATH), 'expected AGENTS.md at repository root');
  const agents = fs.readFileSync(AGENTS_PATH, 'utf8');

  const section5 = section(agents, /^## 5\./m, /^## 6\./m);
  assert.ok(
    section5.includes('@.agents/skills/sdw-release/SKILL.md'),
    'AGENTS.md section 5 autoload must direct the agent to @.agents/skills/sdw-release/SKILL.md'
  );

  const section6 = section(agents, /^## 6\./m, /^## 7\./m);
  assert.ok(
    section6.includes('/sdw-release'),
    'AGENTS.md section 6 router must map the /sdw-release invocation'
  );
  assert.match(
    section6,
    /sdw-release/,
    'AGENTS.md section 6 router bullet must name sdw-release'
  );
});

test('AC3: AGENTS.md treats /sdw-release as explicit authorization to run the full sequence without per-step confirmation', () => {
  const agents = fs.readFileSync(AGENTS_PATH, 'utf8');

  const authPattern = /explicit\s+(authorization|authorisation|authorize|authorise|approval)/i;
  const invocationAuthPattern = /invocation[^\n]{0,120}authoriz/i;
  const noConfirmPattern = /without\s+(?:per-step\s+|further\s+|additional\s+|any\s+)?confirmation/i;
  const noAskPattern = /without\s+(?:asking again|asking\s+for\s+(?:each|per-step)|per-step\s+confirmation)/i;

  let found = false;
  let searchFrom = 0;
  while (true) {
    const idx = agents.indexOf('/sdw-release', searchFrom);
    if (idx === -1) break;
    const window = agents.slice(Math.max(0, idx - 200), idx + 1000);
    const hasAuth = authPattern.test(window) || invocationAuthPattern.test(window);
    const hasNoConfirm = noConfirmPattern.test(window) || noAskPattern.test(window);
    if (hasAuth && hasNoConfirm) {
      found = true;
      break;
    }
    searchFrom = idx + '/sdw-release'.length;
  }

  assert.ok(
    found,
    'AGENTS.md must treat invoking /sdw-release (near each /sdw-release mention) as explicit authorization to run the full release sequence without per-step confirmation'
  );
});
