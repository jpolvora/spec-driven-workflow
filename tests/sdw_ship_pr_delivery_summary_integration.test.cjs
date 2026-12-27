'use strict';

// Spec 00175, task 2: AC4-AC6 of the delivery-summary feature.
// AC1-AC3 are owned by tests/sdw_ship_pr_delivery_summary.test.cjs; these tests
// stay on degradation (AC4), the documented size bound (AC5) and verbatim
// explicit-body preservation (AC6), exercised through the dry-run and GitHub
// create paths so they cover the consumers named in the specification.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const sdwShipPr = require('../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');

const HEAD = 'feature/delivery-summary';
const BASE = 'master';
const SINGLE_SENTENCE_GOAL = 'Deterministic delivery summaries make generated pull request bodies self describing.';
const BULLETS = [
  'Reviewers scan goal prose before commit hashes.',
  'User-visible behaviour moves into the generated body.',
  'Acceptance criteria count becomes visible at a glance.',
  'Split provenance names the parent specification.',
  'Commit hashes stay available below the summary.',
  'Sixth user-visible bullet must not be rendered.',
  'Seventh user-visible bullet must not be rendered.'
];
const AC_LINES = [
  '- AC1: render a delivery summary before the commit list.',
  '- AC2: state goal, bullets, AC count, and tracker id.',
  '- AC3: name the parent for a split child.',
  '- AC4: omit absent sections without an empty heading.',
  '- AC5: bound the section to twelve lines or eight hundred characters.',
  '- AC6: keep an explicit body verbatim apart from keyword and turbo.'
];

function setupWorkspace() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-ship-summary-int-'));
  fs.mkdirSync(path.join(tmpDir, '.sdw', 'specs'), { recursive: true });
  fs.mkdirSync(path.join(tmpDir, '.sdw', 'state'), { recursive: true });
  const config = {
    scmProvider: 'none',
    baseBranch: 'master',
    pushDelivery: false,
    scmCodeReviewEnabled: false,
    requiredBuild: false,
    runAllTests: false,
    securityChecksEnabled: false
  };
  fs.writeFileSync(path.join(tmpDir, '.sdw', 'config.json'), JSON.stringify(config, null, 2), 'utf8');
  return { tmpDir, config };
}

function writeSpec(tmpDir, slug, sections, frontmatter = []) {
  const content = [
    '---',
    'id: "265"',
    `slug: ${slug}`,
    'title: "Delivery summary integration"',
    ...frontmatter,
    '---',
    `# Specification — ${slug}`,
    '',
    ...sections
  ].join('\n');
  fs.writeFileSync(path.join(tmpDir, '.sdw', 'specs', `${slug}.md`), content, 'utf8');
}

function gitExecutor() {
  return (cmd) => {
    if (cmd.startsWith('git log')) {
      return 'a1b2c3d4e5f6\x1fa1b2c3d\x1ffeat(summary): ship delivery prose\x1fSDW Tester\x1f2026-12-16';
    }
    if (cmd.startsWith('git diff')) return 'skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs';
    return '';
  };
}

async function dryRunBody(tmpDir, config, specSlug, explicitBody, runId) {
  const lines = [];
  const originalLog = console.log;
  console.log = (...args) => { lines.push(args.map(String).join(' ')); };
  try {
    await sdwShipPr.runShipPr({
      projectRoot: tmpDir, config, head: HEAD, base: BASE,
      specSlug, body: explicitBody, dryRun: true, runId
    }, gitExecutor());
  } finally {
    console.log = originalLog;
  }
  const header = '[sdw-ship-pr] (dry-run) Assembled pull request body:';
  const start = lines.indexOf(header);
  assert.ok(start >= 0, 'dry-run printed the assembled body header');
  const end = lines.findIndex((line, i) => i > start && line.startsWith('[sdw-ship-pr]'));
  return lines.slice(start + 1, end < 0 ? lines.length : end).join('\n');
}

function deliverySection(body) {
  const start = body.indexOf('## Delivery summary');
  if (start < 0) return null;
  const commits = body.indexOf('## Commits', start);
  assert.ok(commits > start, 'the delivery summary section is followed by the commit list');
  return body.slice(start, commits).replace(/\s+$/, '');
}

function deliveryContent(body) {
  const section = deliverySection(body);
  if (!section) return null;
  return section.split(/\r?\n/).slice(1).join('\n').replace(/^\n+|\n+$/g, '');
}

function githubCreateExecutor() {
  let createdBody = null;
  const base = gitExecutor();
  const executor = (cmd) => {
    if (cmd.startsWith('git log') || cmd.startsWith('git diff')) return base(cmd);
    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
    if (cmd.includes('gh auth status')) return 'Logged in';
    if (cmd.includes('gh repo view')) return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
    if (cmd.includes('gh pr list')) return '[]';
    if (cmd.includes('--body-file')) {
      const match = cmd.match(/--body-file\s+"([^"]+)"/);
      if (match && fs.existsSync(match[1])) createdBody = fs.readFileSync(match[1], 'utf8');
    }
    if (cmd.includes('gh pr create')) return 'https://example.test/pull/175\n';
    return '';
  };
  return { executor, createdBody: () => createdBody };
}

test('00175 AC4: a missing specification degrades to the unchanged body with no empty delivery heading', async () => {
  const { tmpDir, config } = setupWorkspace();
  const slug = '00995-missing-spec';
  const expected = [
    '## Summary',
    `Automated delivery \`${HEAD}\` → \`${BASE}\`.`,
    `- Spec: \`${slug}\``,
    '- Commits: 1',
    '- Files changed: 1',
    '',
    '## Commits',
    '- `a1b2c3d` feat(summary): ship delivery prose (SDW Tester, 2026-12-16)',
    '',
    '## Features',
    '### Features',
    '- `a1b2c3d` feat(summary): ship delivery prose',
    '',
    '## Files changed',
    '- skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs',
    '',
    '## Verification',
    '- Security checks: disabled'
  ].join('\n');
  try {
    const first = await dryRunBody(tmpDir, config, slug);
    const second = await dryRunBody(tmpDir, config, slug);
    assert.strictEqual(first, expected, 'a missing spec renders the exact pre-feature body');
    assert.strictEqual(second, first, 'repeated ships keep the same degraded body');
    assert.doesNotMatch(first, /## Delivery summary/, 'no empty delivery-summary heading is left behind');
    assert.doesNotMatch(first, /self describing|Acceptance criteria:/, 'no spec-derived prose leaks into the degraded body');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00175 AC4: a legacy spec without Part 1 sections adds no delivery heading', async () => {
  const { tmpDir, config } = setupWorkspace();
  const slug = '00996-legacy-sectionless';
  writeSpec(tmpDir, slug, [
    '## Part 1 — For humans',
    '',
    'This specification predates the dual-layer format.',
    ''
  ]);
  try {
    const body = await dryRunBody(tmpDir, config, slug);
    assert.doesNotMatch(body, /## Delivery summary/, 'no headings for absent Goal, bullets or AC sections');
    assert.match(body, /## Commits/, 'the conventional body is intact');
    assert.match(body, /- `a1b2c3d` feat\(summary\): ship delivery prose/, 'the commit list is complete');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00175 AC4: only the sections that exist render, with no empty marker lines', async () => {
  const { tmpDir, config } = setupWorkspace();
  const slug = '00997-goal-only';
  writeSpec(tmpDir, slug, [
    '## Part 1 — For humans',
    '',
    '### Goal',
    '',
    SINGLE_SENTENCE_GOAL,
    '',
    '### Why',
    '',
    'The generated body currently shows only mechanics.',
    ''
  ]);
  try {
    const body = await dryRunBody(tmpDir, config, slug);
    assert.strictEqual(deliverySection(body), `## Delivery summary\n\n${SINGLE_SENTENCE_GOAL}`,
      'the goal-only spec renders exactly the goal and nothing for the absent parts');
    assert.doesNotMatch(body, /Acceptance criteria:|Parent:|Tracker item:/, 'absent meta sections add no placeholder lines');
    assert.match(body, /- `a1b2c3d` feat\(summary\): ship delivery prose/, 'the commit list is untouched');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00175 AC4: an unreadable specification degrades without throwing or an empty heading', async () => {
  const { tmpDir, config } = setupWorkspace();
  const slug = '00998-unreadable-spec';
  fs.mkdirSync(path.join(tmpDir, '.sdw', 'specs', `${slug}.md`));
  try {
    const body = await dryRunBody(tmpDir, config, slug);
    assert.doesNotMatch(body, /## Delivery summary/, 'an unreadable spec leaves no delivery heading');
    assert.match(body, /## Summary/, 'the summary block still renders');
    assert.match(body, /- `a1b2c3d` feat\(summary\): ship delivery prose/, 'the commit list still renders');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00175 AC4: the GitHub create path omits the delivery section when the spec is missing', async () => {
  const { tmpDir, config } = setupWorkspace();
  config.scmProvider = 'github';
  config.pushDelivery = true;
  const slug = '00999-missing-spec-gh';
  const { executor, createdBody } = githubCreateExecutor();
  try {
    await sdwShipPr.runShipPr({
      projectRoot: tmpDir, config, head: HEAD, base: BASE, specSlug: slug
    }, executor);
    const body = createdBody();
    assert.ok(body, 'the GitHub create path supplied a body file');
    assert.doesNotMatch(body, /## Delivery summary/, 'the created PR body has no empty delivery heading');
    assert.match(body, /## Commits/, 'the created PR body keeps the conventional sections');
    assert.match(body, /- `a1b2c3d` feat\(summary\): ship delivery prose/, 'the created PR body keeps the commit list');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00175 AC5: an oversized specification keeps the delivery summary within 12 lines and 800 characters', async () => {
  const { tmpDir, config } = setupWorkspace();
  const slug = '01000-oversized-spec';
  const longSentence = (word) => `${Array.from({ length: 90 }, () => word).join(' ')}. `;
  const oversizedGoal = longSentence('delivery') + longSentence('reviewers');
  writeSpec(tmpDir, slug, [
    '## Part 1 — For humans',
    '',
    '### Goal',
    '',
    oversizedGoal,
    '',
    '### User-visible change',
    '',
    ...BULLETS.map((b) => `- ${b}`),
    '',
    '## Part 2 — For the implementing agent',
    '',
    '### Acceptance Criteria',
    '',
    ...AC_LINES
  ], ['sourceIssue: 265']);
  try {
    const body = await dryRunBody(tmpDir, config, slug);
    const content = deliveryContent(body);
    assert.ok(content !== null, 'an oversized spec still renders a delivery summary section');
    const lineCount = content.split(/\r?\n/).length;
    assert.ok(lineCount <= 12, `the delivery summary is bounded to at most 12 lines (got ${lineCount})`);
    assert.ok(content.length <= 800, `the delivery summary is bounded to at most 800 characters (got ${content.length})`);
    assert.match(body, /- `a1b2c3d` feat\(summary\): ship delivery prose/, 'the commit list stays complete despite the bound');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00175 AC6: an explicit dry-run body is preserved byte for byte', async () => {
  const { tmpDir, config } = setupWorkspace();
  const slug = '01001-explicit-dry-run';
  const explicit = 'Hand-written delivery notes.\n\nSecond paragraph, with `code` and a trailing line.\n';
  try {
    const body = await dryRunBody(tmpDir, config, slug, explicit);
    assert.strictEqual(body, explicit, 'the explicit body is shipped verbatim, with no keyword or turbo disclosure added');
    assert.doesNotMatch(body, /## Delivery summary/, 'the explicit path does not append a generated summary');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00175 AC6: the GitHub create path sends the explicit body byte for byte', async () => {
  const { tmpDir, config } = setupWorkspace();
  config.scmProvider = 'github';
  config.pushDelivery = true;
  const slug = '01002-explicit-gh';
  const explicit = 'Reviewer notes line one.\nLine two stays exactly as authored.\n';
  const { executor, createdBody } = githubCreateExecutor();
  try {
    await sdwShipPr.runShipPr({
      projectRoot: tmpDir, config, head: HEAD, base: BASE, specSlug: slug, body: explicit
    }, executor);
    assert.strictEqual(createdBody(), explicit, 'the created PR keeps the explicit body verbatim');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00427 AC7: repeated run dry-runs render exactly one datasheet and keep the delivery section', async () => {
  const { tmpDir, config } = setupWorkspace();
  const slug = '01004-datasheet-repeat';
  writeSpec(tmpDir, slug, [
    '## Part 1 — For humans',
    '',
    '### Goal',
    '',
    SINGLE_SENTENCE_GOAL,
    '',
    '### Why',
    '',
    'The generated body currently shows only mechanics.',
    ''
  ]);
  const runId = 'run-datasheet-repeat-1';
  const step = (name) => ({
    name, status: 'completed',
    startedAt: '2026-01-01T00:00:00.000Z', completedAt: '2026-01-01T00:00:10.000Z', output: {}
  });
  fs.writeFileSync(path.join(tmpDir, '.sdw', 'state', `${runId}.state.json`), JSON.stringify({
    runId,
    specSlug: slug,
    specPath: `.sdw/specs/${slug}.md`,
    mode: 'full',
    score: 9,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:01:00.000Z',
    steps: { 4: step('implementation'), 6: step('delivery_commit'), 7: step('code_review') }
  }, null, 2), 'utf8');
  try {
    const first = await dryRunBody(tmpDir, config, slug, undefined, runId);
    const second = await dryRunBody(tmpDir, config, slug, undefined, runId);
    assert.strictEqual(second, first, 'repeated run ships render a byte-identical body');
    assert.strictEqual((first.match(/^## Run datasheet$/gm) || []).length, 1, 'exactly one datasheet renders');
    const delivery = first.indexOf('## Delivery summary');
    const datasheet = first.indexOf('## Run datasheet');
    const commits = first.indexOf('## Commits');
    assert.ok(delivery >= 0 && datasheet > delivery && commits > datasheet,
      'datasheet sits between delivery summary and commits');
    assert.match(first, new RegExp(`Run id: ${runId}`), 'datasheet names the run');
    assert.match(first, /- `a1b2c3d` feat\(summary\): ship delivery prose/, 'commit list is untouched');
    const explicit = await dryRunBody(tmpDir, config, slug, 'Hand-written notes.', runId);
    assert.strictEqual(explicit, 'Hand-written notes.', 'explicit run body stays verbatim with no datasheet');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00175 AC6: closing keyword and turbo disclosure are the only additions to an explicit body', () => {
  const explicit = 'Curated delivery notes.\n\nA second paragraph.';
  const body = sdwShipPr.buildPrBody({
    explicit,
    specSlug: '01003-explicit-turbo',
    head: HEAD,
    base: BASE,
    commits: [],
    files: [],
    issueLink: { present: true, keyword: 'Closes #265', id: '265', provider: 'github' },
    turbo: true
  });
  assert.ok(body.startsWith(explicit), 'the explicit text is preserved verbatim as the body prefix');
  assert.ok(body.includes(`\n\n## Turbo delivery\n${sdwShipPr.TURBO_DISCLOSURE}`), 'the turbo disclosure is appended');
  assert.ok(body.endsWith('\n\nCloses #265'), 'the closing keyword is appended at the end');
  assert.strictEqual((body.match(/^Closes /gm) || []).length, 1, 'the closing keyword appears exactly once');
});
