'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const repoRoot = path.resolve(__dirname, '..');
const githubDir = path.join(repoRoot, '.github');
const workflowsDir = path.join(githubDir, 'workflows');

const ciYmlPath = path.join(workflowsDir, 'ci.yml');
const reviewYmlPath = path.join(workflowsDir, 'agentic-code-review.yml');
const releaseYmlPath = path.join(workflowsDir, 'release.yml');
const promptMdPath = path.join(githubDir, 'agentic-code-reviewers-prompt.md');
const readmeMdPath = path.join(githubDir, 'AUTOMATION.md');

function parseNodeVersionList(content, key) {
  const escaped = key.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
  const inline = content.match(new RegExp(`${escaped}:\\s*\\[([^\\]]+)\\]`));
  if (inline) {
    return inline[1].split(',').map((value) => value.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
  }
  const block = content.match(new RegExp(`${escaped}:\\s*\\r?\\n((?:[ \\t]*-[ \\t]*[^\\r\\n]*(?:\\r?\\n|$))+)`));
  if (block) {
    return [...block[1].matchAll(/-[ \t]*([^\r\n#]+)/g)].map((match) => match[1].trim().replace(/^["']|["']$/g, ''));
  }
  return null;
}

test('AC1 & AC15: GitHub Actions workflow files exist and use official actions only', () => {
  assert.ok(fs.existsSync(ciYmlPath), 'ci.yml must exist');
  assert.ok(fs.existsSync(reviewYmlPath), 'agentic-code-review.yml must exist');
  assert.ok(fs.existsSync(releaseYmlPath), 'release.yml must exist');

  const files = [ciYmlPath, reviewYmlPath, releaseYmlPath];
  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    const actionUses = content.match(/uses:\s*([^\s]+)/g) || [];
    for (const useLine of actionUses) {
      const actionName = useLine.replace(/uses:\s*/, '').trim();
      assert.ok(
        actionName.startsWith('actions/checkout') ||
        actionName.startsWith('actions/setup-node') ||
        actionName.startsWith('actions/upload-artifact') ||
        actionName.startsWith('actions/download-artifact'),
        `Workflow ${path.basename(file)} must only use official GitHub actions, found: ${actionName}`
      );
    }
  }
});

test('AC2, AC3, AC4 & AC5: Continuous Integration workflow specification (ci.yml)', () => {
  const content = fs.readFileSync(ciYmlPath, 'utf8');

  // AC2: Pull request triggers and authoring mode validation
  assert.ok(content.includes('pull_request:'), 'Must trigger on pull_request');
  assert.ok(content.includes('opened') && content.includes('synchronize') && content.includes('reopened'), 'Must trigger on PR opened, synchronize, reopened');
  assert.ok(content.includes('--mode=authoring'), 'Must validate specs in authoring mode');
  assert.ok(content.includes('.sdw/specs'), 'Must target .sdw/specs');

  // AC3: Unit test execution
  assert.ok(content.includes('npm test'), 'Must execute npm test');

  // AC4: Packaging verification execution guarded by script presence
  assert.ok(content.includes('scripts/verify_skills.cjs'), 'Must reference packaging verification script');

  // AC5: Node.js 22, 24, and 26 compatibility matrix (spec 00147 v02)
  assert.match(content, /strategy:\s*\r?\n\s+matrix:\s*\r?\n\s+node-version:/, 'test job must declare strategy.matrix.node-version');
  assert.deepEqual(
    parseNodeVersionList(content, 'node-version'),
    ['22', '24', '26'],
    'test job matrix must run on Node 22, 24, and 26'
  );
  const setupAt = content.indexOf('actions/setup-node');
  assert.ok(setupAt !== -1, 'ci.yml must configure Node with actions/setup-node');
  const setupBlock = content.slice(setupAt, setupAt + 300);
  assert.match(setupBlock, /node-version:\s*['"]?\$\{\{\s*matrix\.node-version\s*\}\}['"]?/, 'setup-node must consume matrix.node-version');
});

test('AC5 (00147): repository rulesets require the Node matrix test check contexts', () => {
  const rulesetDir = path.join(githubDir, 'rulesets');
  const contextsFor = (file) => {
    const ruleset = JSON.parse(fs.readFileSync(path.join(rulesetDir, file), 'utf8'));
    const rule = ruleset.rules.find((entry) => entry.type === 'required_status_checks');
    assert.ok(rule, `${file} must declare required_status_checks`);
    return rule.parameters.required_status_checks.map((entry) => entry.context).sort();
  };
  assert.deepEqual(
    contextsFor('develop.json'),
    ['review', 'test (22)', 'test (24)', 'test (26)'],
    'develop ruleset must require each matrix test check and review'
  );
  assert.deepEqual(
    contextsFor('master.json'),
    ['promotion-guard', 'review', 'test (22)', 'test (24)', 'test (26)'],
    'master ruleset must require each matrix test check, review, and promotion-guard'
  );
});

test('AC4 (00147): operational workflows keep the supported recommended default Node 22 without a test matrix', () => {
  const operational = [
    path.join(workflowsDir, 'release.yml'),
    path.join(workflowsDir, 'deploy-site.yml'),
    path.join(workflowsDir, 'agentic-code-review.yml')
  ];
  for (const file of operational) {
    const content = fs.readFileSync(file, 'utf8');
    const label = path.basename(file);
    const setupAt = content.indexOf('actions/setup-node');
    assert.ok(setupAt !== -1, `${label} must configure Node with actions/setup-node`);
    const setupBlock = content.slice(setupAt, setupAt + 300);
    assert.match(setupBlock, /node-version:\s*['"]?22['"]?\s*(?:\r?\n|$)/, `${label} must keep the supported recommended default Node 22`);
    assert.doesNotMatch(content, /\bmatrix\.node-version\b/, `${label} must not declare a per-version test matrix`);
    assert.doesNotMatch(content, /Node\.js 22 only|Node 22 only|pinned to Node 22/i, `${label} must not claim Node 22 exclusivity`);
  }
});

test('AC6, AC7, AC8, AC9, AC10, AC16, AC17 & AC20: Agentic Code Review workflow', () => {
  const content = fs.readFileSync(reviewYmlPath, 'utf8');

  // AC6: Agentic reviewer execution
  assert.ok(content.includes('agentic-code-reviewers'), 'Must invoke agentic code reviewer');

  // AC7: Variables with documented fallback defaults
  assert.ok(content.includes('vars.SDW_CODE_REVIEW_ENGINE'), 'Must check SDW_CODE_REVIEW_ENGINE');
  assert.ok(content.includes("'opencode-v2'"), 'Default engine must be opencode-v2');
  assert.ok(content.includes('vars.SDW_CODE_REVIEW_MODEL'), 'Must check SDW_CODE_REVIEW_MODEL');
  assert.ok(content.includes("'opencode-go/beam-contributor'"), 'Default model must be opencode-go/beam-contributor');
  assert.ok(content.includes('vars.SDW_CODE_REVIEW_VARIANT'), 'Must check SDW_CODE_REVIEW_VARIANT');
  assert.ok(content.includes("'max'"), 'Default variant must be max');

  // AC8 & AC20: Credential check, skip notice and fork safety
  assert.ok(content.includes('Review skipped: no OPENCODE_API_KEY or CURSOR_API_KEY secret configured'), 'Must emit standardized skip notice');

  // AC9: Unresolved thread blocking
  assert.ok(content.includes('reviewThreads'), 'Must query reviewThreads via GraphQL');
  assert.ok(content.includes('isResolved == false and .isOutdated == false'), 'Must filter unresolved and non-outdated threads');
  assert.ok(content.includes('unresolved review thread(s)'), 'Must block merge with actionable error when threads exist');

  // AC10: Review prompt asset usage
  assert.ok(content.includes('--stack Custom'), 'Must use Custom stack');
  assert.ok(content.includes('--custom-prompt .github/agentic-code-reviewers-prompt.md'), 'Must pass review prompt asset');

  // AC16: Minimal permissions
  assert.ok(content.includes('contents: read'), 'Must request contents: read');
  assert.ok(content.includes('pull-requests: write'), 'Must request pull-requests: write');

  // AC17: Manual PR dispatch resolution
  assert.ok(content.includes('workflow_dispatch:'), 'Must support workflow_dispatch');
  assert.ok(content.includes('gh pr view'), 'Must resolve PR metadata using gh CLI');
});

test('AC11: Review prompt asset encoding SDW conformance checks', () => {
  assert.ok(fs.existsSync(promptMdPath), 'Prompt markdown file must exist');
  const content = fs.readFileSync(promptMdPath, 'utf8');

  // SDW conformance checks the reviewer must still enforce
  assert.ok(content.includes('harness'), 'Must check harness/vendor coupling');
  assert.ok(content.includes('Runtime dependency'), 'Must check zero external runtime dependencies');
  assert.ok(content.includes('git commit'), 'Must check version control operations safety');
  assert.ok(content.includes('Acceptance criterion'), 'Must check acceptance criteria conformance');

  // Behavioral gating and noise control
  assert.ok(content.includes('Maximum 6 findings'), 'Must cap findings per review');
  assert.ok(content.includes('ONE thread'), 'Must require one thread per defect class');
  assert.ok(content.includes('Documentation wording'), 'Must exclude documentation wording churn');
});

test('AC12, AC13, AC14 & AC18: Release and distribution workflow', () => {
  const content = fs.readFileSync(releaseYmlPath, 'utf8');

  // AC12: Trigger on v*.*.* tags
  assert.ok(content.includes("'v*.*.*'"), 'Must trigger on semantic version tags');
  assert.ok(content.includes('--mode=authoring'), 'Must validate specifications');
  assert.ok(content.includes('npm test'), 'Must execute unit test suite');
  assert.ok(content.includes('scripts/verify_skills.cjs'), 'Must check packaging verification');

  // AC13: Manual dispatch with verify_only option
  assert.ok(content.includes('workflow_dispatch:'), 'Must support manual dispatch');
  assert.ok(content.includes('verify_only'), 'Must provide verify_only input');

  // AC18: Distribution via npx skills without build artifacts
  assert.ok(content.includes('gh release create'), 'Must create GitHub release');
  assert.ok(!content.includes('upload-artifact') || !content.includes('dist/'), 'Must not publish build artifacts for npx skills distribution');
});

test('AC19: Documentation asset (.github/AUTOMATION.md)', () => {
  assert.ok(fs.existsSync(readmeMdPath), 'AUTOMATION.md must exist in .github/');
  const content = fs.readFileSync(readmeMdPath, 'utf8');

  assert.ok(content.includes('ci.yml'), 'Must document ci.yml');
  assert.ok(content.includes('agentic-code-review.yml'), 'Must document agentic-code-review.yml');
  assert.ok(content.includes('release.yml'), 'Must document release.yml');
  assert.ok(content.includes('SDW_CODE_REVIEW_ENGINE'), 'Must document review engine variable');
  assert.ok(content.includes('OPENCODE_API_KEY') && content.includes('CURSOR_API_KEY'), 'Must document required secrets');
  assert.ok(content.includes('Branch Protection'), 'Must document branch protection recommendations');
  assert.ok(content.includes('npx skills'), 'Must document skills distribution via npx skills');
});
