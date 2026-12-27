'use strict';

// Spec 00175: a generated pull-request body must carry a delivery summary
// derived from the specification, ahead of the commit list. These tests pin
// AC1-AC3 through the public sdw-ship-pr surfaces and stay silent on AC4-AC6,
// which other tasks own.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const sdwShipPr = require('../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');

const GOAL = 'Deterministic delivery summaries make generated pull request bodies self describing. Reviewers no longer open the specification to recover intent.';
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
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-ship-summary-'));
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

function writeSpec(tmpDir, slug, { title, goal = GOAL, bullets = [], acLines = [], extraFrontmatter = '' }) {
  const spec = [
    '---',
    'id: "265"',
    `slug: ${slug}`,
    `title: "${title}"`,
    'source: github',
    'sourceIssue: 265',
    'type: feature',
    'status: ready-to-implement',
    extraFrontmatter,
    '---',
    `# Specification — ${title}`,
    '',
    '## Part 1 — For humans',
    '',
    '### Goal',
    '',
    goal,
    '',
    '### User-visible change',
    '',
    ...bullets.map((b) => `- ${b}`),
    '',
    '### Why',
    '',
    'The generated body currently shows only mechanics.',
    '',
    '## Part 2 — For the implementing agent',
    '',
    '### Acceptance Criteria',
    '',
    ...acLines,
    ''
  ].filter((line) => line !== undefined).join('\n');
  fs.writeFileSync(path.join(tmpDir, '.sdw', 'specs', `${slug}.md`), spec, 'utf8');
}

function gitExecutor() {
  return (cmd) => {
    if (cmd.startsWith('git log')) {
      return 'a1b2c3d4e5f6\x1fa1b2c3d\x1ffeat(summary): ship delivery prose\x1fSDW Tester\x1f2026-12-16';
    }
    if (cmd.startsWith('git diff')) return 'M\tskills/sdw-ship-pr/scripts/sdw_ship_pr.cjs';
    return '';
  };
}

async function generatedBody(tmpDir, config, specSlug, executor = gitExecutor(), runId) {
  const lines = [];
  const originalLog = console.log;
  console.log = (...args) => { lines.push(args.map(String).join(' ')); };
  try {
    await sdwShipPr.runShipPr({
      projectRoot: tmpDir, config, head: 'feature/delivery-summary', base: 'master', specSlug, dryRun: true, runId
    }, executor);
  } finally {
    console.log = originalLog;
  }
  return lines.join('\n');
}

function summarySection(body) {
  const start = body.indexOf('## Summary');
  const end = body.indexOf('## Commits');
  assert.ok(start >= 0, 'the generated body has a ## Summary block');
  assert.ok(end > start, 'the generated body has a ## Commits block after the summary');
  return body.slice(start, end);
}

test('00175 AC1: a generated body renders spec-derived delivery prose before the commit list', async () => {
  const { tmpDir, config } = setupWorkspace();
  const slug = '00990-delivery-summary-basic';
  writeSpec(tmpDir, slug, {
    title: 'Basic delivery summary',
    bullets: BULLETS.slice(0, 3),
    acLines: AC_LINES.slice(0, 3)
  });
  try {
    const body = await generatedBody(tmpDir, config, slug);
    const summary = summarySection(body);
    assert.match(summary, /self describing/i, 'the spec goal prose is rendered into the summary region');
    assert.match(summary, /no longer open the specification/i, 'the second goal sentence is rendered too');
    assert.ok(body.indexOf('self describing') < body.indexOf('## Commits'), 'the summary precedes the commit list');
    assert.match(body, /^-\s+`a1b2c3d` feat\(summary\): ship delivery prose/m, 'the commit list is still present');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00175 AC2: the summary states goal, up to five bullets, the AC count/range, and the tracker id', async () => {
  const { tmpDir, config } = setupWorkspace();
  const slug = '00991-delivery-summary-full';
  writeSpec(tmpDir, slug, { title: 'Full delivery summary', bullets: BULLETS, acLines: AC_LINES });
  try {
    const summary = summarySection(await generatedBody(tmpDir, config, slug));

    assert.match(summary, /self describing/i, 'the goal is stated in one or two sentences');
    assert.match(summary, /no longer open the specification/i, 'the goal keeps both sentences');

    const bulletMarker = /\b(Reviewers scan|User-visible behaviour|Acceptance criteria count|Split provenance|Commit hashes stay|Sixth user-visible|Seventh user-visible)\b/;
    const renderedBullets = summary.split(/\r?\n/)
      .filter((line) => /^\s*[-*]\s+/.test(line) && bulletMarker.test(line));
    assert.ok(renderedBullets.length >= 1 && renderedBullets.length <= 5,
      `the summary renders between one and five user-visible bullets (got ${renderedBullets.length})`);
    assert.doesNotMatch(summary, /Sixth user-visible bullet/, 'a sixth user-visible bullet is not rendered');
    assert.doesNotMatch(summary, /Seventh user-visible bullet/, 'a seventh user-visible bullet is not rendered');

    assert.ok(
      /(?:acceptance criteria|AC count|ACs)\D{0,60}\b6\b/i.test(summary) || /\b6\s+(?:acceptance criteria|ACs)\b/i.test(summary),
      'the summary states the acceptance-criteria count (6)'
    );
    assert.ok(
      /AC\s*1\s*[-–—,]\s*AC?\s*6/i.test(summary) || /\bAC\s*1\b[\s\S]{0,160}\bAC\s*6\b/i.test(summary),
      'the summary carries a compact AC list or range covering AC1 through AC6'
    );

    const nonClosingLines = summary.split(/\r?\n/)
      .filter((line) => !/^\s*(Closes|Fixes|Resolves)\b/i.test(line.trim()));
    assert.ok(nonClosingLines.some((line) => /\b265\b/.test(line)),
      'the linked tracker item id is stated in the summary prose, not only in the closing keyword');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00175 AC3: a split child names its parent specification and the delivered parent AC range', async () => {
  const { tmpDir, config } = setupWorkspace();
  const slug = '00992-split-child-summary';
  const splitGoal = 'This split delivers parent specification 00888-normal-spec AC3-AC7, renumbered locally AC1-AC5. ' + GOAL;
  writeSpec(tmpDir, slug, {
    title: 'Split child delivery summary',
    goal: splitGoal,
    bullets: BULLETS.slice(0, 2),
    acLines: AC_LINES.slice(0, 5)
  });
  try {
    const summary = summarySection(await generatedBody(tmpDir, config, slug));
    assert.match(summary, /00888/, 'the parent specification is named in the delivery summary');
    assert.match(summary, /AC\s*3\s*[-–—]\s*AC?\s*7/i, 'the delivered parent AC range AC3-AC7 is named');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00175 AC1: repeated dry-run ships render the same spec-derived summary', async () => {
  const { tmpDir, config } = setupWorkspace();
  const slug = '00993-delivery-summary-repeat';
  writeSpec(tmpDir, slug, {
    title: 'Repeatable delivery summary',
    bullets: BULLETS.slice(0, 4),
    acLines: AC_LINES
  });
  try {
    const first = summarySection(await generatedBody(tmpDir, config, slug));
    const second = summarySection(await generatedBody(tmpDir, config, slug));
    assert.strictEqual(second, first, 're-shipping the same spec re-renders a byte-identical summary');
    assert.match(first, /self describing/i, 'the stable summary is derived from the specification');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00175 AC1: the GitHub pull-request creation path sends the spec-derived summary in the body', async () => {
  const { tmpDir, config } = setupWorkspace();
  config.scmProvider = 'github';
  config.pushDelivery = true;
  const slug = '00994-delivery-summary-gh';
  writeSpec(tmpDir, slug, {
    title: 'GitHub delivery summary',
    bullets: BULLETS.slice(0, 3),
    acLines: AC_LINES
  });

  let createdBody = null;
  const executor = (cmd) => {
    if (cmd.startsWith('git log')) return gitExecutor()(cmd);
    if (cmd.startsWith('git diff')) return gitExecutor()(cmd);
    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
    if (cmd.includes('gh auth status')) return 'Logged in';
    if (cmd.includes('gh repo view')) return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
    if (cmd.includes('gh pr list')) return '[]';
    if (cmd.includes('--body-file')) {
      const match = cmd.match(/--body-file\s+"([^"]+)"/);
      if (match && fs.existsSync(match[1])) createdBody = fs.readFileSync(match[1], 'utf8');
    }
    if (cmd.includes('gh pr create')) return 'https://example.test/pull/94\n';
    return '';
  };

  try {
    await sdwShipPr.runShipPr({
      projectRoot: tmpDir, config, head: 'feature/delivery-summary-gh', base: 'master', specSlug: slug
    }, executor);
    assert.ok(createdBody, 'the GitHub create path supplied a body file');
    assert.match(createdBody, /self describing/i, 'the created PR body carries the spec-derived goal prose');
    assert.ok(createdBody.indexOf('self describing') < createdBody.indexOf('## Commits'),
      'the summary appears before the commit list in the created PR body');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00427 AC1: a run body places the datasheet between the delivery summary and commits, leaving the summary unchanged', async () => {
  const { tmpDir, config } = setupWorkspace();
  const slug = '00990-delivery-summary-basic';
  writeSpec(tmpDir, slug, {
    title: 'Basic delivery summary',
    bullets: BULLETS.slice(0, 3),
    acLines: AC_LINES.slice(0, 3)
  });
  const runId = 'run-delivery-datasheet-1';
  const step = (name, status) => ({
    name, status, startedAt: '2026-01-01T00:00:00.000Z', completedAt: '2026-01-01T00:00:10.000Z', output: {}
  });
  fs.writeFileSync(path.join(tmpDir, '.sdw', 'state', `${runId}.state.json`), JSON.stringify({
    runId,
    specSlug: slug,
    specPath: `.sdw/specs/${slug}.md`,
    mode: 'full',
    score: 9,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:01:00.000Z',
    steps: {
      4: step('implementation', 'completed'),
      6: step('delivery_commit', 'completed'),
      7: step('code_review', 'completed')
    }
  }, null, 2), 'utf8');
  try {
    const withoutRun = summarySection(await generatedBody(tmpDir, config, slug));
    const body = await generatedBody(tmpDir, config, slug, gitExecutor(), runId);
    const delivery = body.indexOf('## Delivery summary');
    const datasheet = body.indexOf('## Run datasheet');
    const commits = body.indexOf('## Commits');
    assert.ok(delivery >= 0 && datasheet > delivery && commits > datasheet,
      'datasheet sits between delivery summary and commits');
    assert.match(body.slice(datasheet, commits), new RegExp(`Run id: ${runId}`), 'datasheet names the run');
    assert.ok(body.includes(withoutRun), 'the delivery summary renders byte-identically alongside the datasheet');
    assert.match(withoutRun, /self describing/i, 'baseline summary still carries the goal prose');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00175 CR-004: the goal joins its first two sentences with a single space', async () => {
  const { tmpDir, config } = setupWorkspace();
  const slug = '00995-goal-sentence-spacing';
  writeSpec(tmpDir, slug, {
    title: 'Goal sentence spacing',
    bullets: BULLETS.slice(0, 1),
    acLines: AC_LINES.slice(0, 1)
  });
  try {
    const summary = summarySection(await generatedBody(tmpDir, config, slug));
    assert.ok(summary.includes(GOAL), 'the first two goal sentences render as exact prose with a single space between them');
    assert.doesNotMatch(summary, /self describing\.\s{2,}Reviewers/, 'the sentence join does not emit a double space');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00175 CR-001: the delivery-summary contract is documented in the protocol, FEATURES, and site copy', () => {
  const repoRoot = path.resolve(__dirname, '..');
  const protocol = fs.readFileSync(path.join(repoRoot, 'skills', 'sdw-ship-pr', 'references', 'ship_protocol.md'), 'utf8');
  assert.match(protocol, /## Delivery summary/i, 'ship_protocol.md names the delivery summary section');
  assert.match(protocol, /between `## Summary` and `## Commits`/i, 'ship_protocol.md states the placement');
  assert.match(protocol, /### Goal/i, 'ship_protocol.md names the Goal source');
  assert.match(protocol, /### User-visible change/i, 'ship_protocol.md names the User-visible change source');
  assert.match(protocol, /acceptance-criteria count/i, 'ship_protocol.md names the AC count');
  assert.match(protocol, /compact list or contiguous range/i, 'ship_protocol.md documents the AC list/range');
  assert.match(protocol, /tracker item id/i, 'ship_protocol.md names the tracker item id');
  assert.match(protocol, /parent specification/i, 'ship_protocol.md documents split parent provenance');
  assert.match(protocol, /12 lines and 800 characters/i, 'ship_protocol.md documents the line/character bound');
  assert.match(protocol, /omitted without leaving an empty/i, 'ship_protocol.md documents absent-section omission');
  assert.match(protocol, /explicit pull-request body[\s\S]{0,120}verbatim/i, 'ship_protocol.md preserves explicit bodies verbatim');

  const features = fs.readFileSync(path.join(repoRoot, 'FEATURES.md'), 'utf8');
  assert.match(features, /Spec-Derived Delivery Summary/i, 'FEATURES.md carries the ship-pr delivery-summary entry');
  const html = fs.readFileSync(path.join(repoRoot, 'docs', 'index.html'), 'utf8');
  assert.match(html, /Generated PR bodies include a spec-derived delivery summary/i, 'docs/index.html mentions the PR-body delivery summary');
});
