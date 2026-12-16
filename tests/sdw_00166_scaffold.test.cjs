'use strict';

// 00166 AC1/AC2/AC3/AC7 (Test Authoring: Core Logic & Foundation).
// TDD RED: synthesizeCanonicalSpec() still emits `# Specification — <title>`
// plus the retired Part 1/Part 2 headings, so the canonical-shape assertions
// below fail until the scaffold lands. The producer is shared by `sdw-spec new`
// and `sdw-spec import` (the spec names it as the only scaffold producer).

const test = require('node:test');
const assert = require('node:assert/strict');

const creator = require('../skills/sdw-spec/scripts/spec_creator.cjs');

const PLAN = '## Implementation Plan';
const RETIRED = ['## Part 1 — For humans', '## Part 2 — For the implementing agent'];

function frontmatterBlock(content) {
  const lines = content.split('\n');
  assert.equal(lines[0], '---', 'spec must open with a frontmatter fence');
  const end = lines.findIndex((line, index) => index > 0 && line.trim() === '---');
  assert.ok(end > 0, 'frontmatter must close with a fence');
  return lines.slice(1, end).join('\n');
}

function firstH1AfterFrontmatter(content) {
  const lines = content.split('\n');
  const fmEnd = lines.findIndex((line, index) => index > 0 && line.trim() === '---');
  assert.ok(fmEnd > 0, 'frontmatter must close');
  for (let i = fmEnd + 1; i < lines.length; i += 1) {
    if (/^# [^#]/.test(lines[i])) return { text: lines[i], index: i, lines };
  }
  return null;
}

function assertCanonicalScaffold(content, title) {
  const h1 = firstH1AfterFrontmatter(content);
  assert.ok(h1, 'scaffold must carry an H1 after frontmatter');
  assert.equal(h1.text, `# ${title}`, 'the first H1 must be the full title with no added prefix');

  assert.ok(content.includes(PLAN), `scaffold must include the exact heading ${PLAN}`);
  assert.ok(content.indexOf(`# ${title}`) < content.indexOf(PLAN), 'the H1 must precede the plan heading');

  for (const heading of RETIRED) {
    assert.ok(!content.includes(heading), `scaffold must not carry the retired heading ${heading}`);
  }

  // Human prose sits directly after the H1, with no intervening heading.
  const after = h1.lines.slice(h1.index + 1);
  const firstNonEmpty = after.find((line) => line.trim() !== '');
  assert.ok(firstNonEmpty, 'human prose must follow the H1');
  assert.ok(!/^#{1,6}\s/.test(firstNonEmpty), `the line after the H1 must be prose, not a heading: ${firstNonEmpty}`);
}

test('00166 AC1/AC2/AC3: new-spec scaffold opens with the full title and one Implementation Plan area', () => {
  const title = 'Spec template full title on top';
  const content = creator.synthesizeCanonicalSpec({
    slug: '00166-scaffold',
    title,
    description: 'Scaffold ready for refine authoring.',
    acceptanceCriteria: ['The system shall render a canonical scaffold.'],
    isTracker: false,
  });
  assertCanonicalScaffold(content, title);
  assert.ok(frontmatterBlock(content).includes(title), 'frontmatter carries the full title');
});

test('00166 AC1 import path: tracker-prepared scaffold uses the same canonical shape', () => {
  const title = 'Imported issue keeps its full title';
  const content = creator.synthesizeCanonicalSpec({
    id: '246',
    slug: '00166-import-scaffold',
    title,
    source: 'github',
    sourceIssue: '246',
    sourceRepo: 'org/repo',
    description: 'Imported issue body.',
    acceptanceCriteria: ['The system shall preserve the imported title.'],
    isTracker: true,
  });
  assertCanonicalScaffold(content, title);
});

test('00166 AC7: a title over 200 characters survives byte-for-byte in frontmatter and H1', () => {
  const longTitle = `Canonical long title ${'A'.repeat(240)} END_166_UNIQUE`;
  assert.ok(longTitle.length > 200, 'fixture title exceeds 200 characters');
  const content = creator.synthesizeCanonicalSpec({
    slug: '00166-long-title',
    title: longTitle,
    description: 'Long title scaffold.',
    acceptanceCriteria: ['The system shall keep the complete title.'],
    isTracker: false,
  });

  assert.ok(frontmatterBlock(content).includes(longTitle), 'frontmatter preserves the complete title');
  const h1 = firstH1AfterFrontmatter(content);
  assert.ok(h1, 'scaffold must carry an H1');
  assert.equal(h1.text, `# ${longTitle}`, 'H1 preserves the complete title untruncated');
  assert.ok(content.split(longTitle).length - 1 >= 2, 'the full title appears in both frontmatter and H1');
  assert.ok(!content.includes(`${longTitle.slice(0, 40)}...`), 'the title must not be ellipsis-truncated');
});

test('00166 AC1/AC7 stateful: a second scaffold with the same long title stays canonical', () => {
  const longTitle = `Repeatable title ${'B'.repeat(220)} TAIL_166`;
  const options = {
    slug: '00166-repeat-long',
    title: longTitle,
    acceptanceCriteria: ['The system shall keep the full title on every scaffold.'],
  };
  const first = creator.synthesizeCanonicalSpec(options);
  const second = creator.synthesizeCanonicalSpec(options);
  assertCanonicalScaffold(first, longTitle);
  assertCanonicalScaffold(second, longTitle);
  assert.equal(frontmatterBlock(first).includes(longTitle), frontmatterBlock(second).includes(longTitle));
});
