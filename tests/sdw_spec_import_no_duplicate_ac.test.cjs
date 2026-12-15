'use strict';

// Spec 00139 (issue #209): sdw-spec import must not duplicate a tracker
// body's own acceptance-criteria section (once embedded in Description and
// again in the Acceptance sketch), and preparation must never fabricate
// EARS criteria from checklist text (00131 no-synthesis property): no
// ensure-wrap for `-eed` base verbs, no shall-splice for unlisted heads or
// bare negation.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');

const {
  importRemoteSpec,
  synthesizeCanonicalSpec
} = require('../skills/sdw-spec/scripts/spec_creator.cjs');
const { extractAcceptanceCriteria } = require('../skills/sdw-spec/scripts/providers/base.cjs');
const { validateFile } = require('../skills/sdw-spec/scripts/validate_spec.cjs');

function setupWorkspace() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-spec-00139-'));
  const sdwDir = path.join(tmpDir, '.sdw');
  fs.mkdirSync(path.join(sdwDir, 'specs'), { recursive: true });
  fs.mkdirSync(path.join(sdwDir, 'state'), { recursive: true });
  fs.writeFileSync(path.join(sdwDir, 'config.json'), JSON.stringify({
    specsDir: '{projectRoot}/.sdw/specs',
    stateDir: '{projectRoot}/.sdw/state',
    scoreMin: 8
  }, null, 2), 'utf8');
  return { tmpDir, specsDir: path.join(sdwDir, 'specs') };
}

function providerFor(item) {
  return {
    async fetchWorkItem(id) {
      return { id: String(id), source: 'github', sourceUrl: `https://github.com/org/repo/issues/${id}`, ...item };
    },
    async queryWorkItems() { return []; }
  };
}

function sectionBody(content, heading) {
  const start = content.search(new RegExp(`^${heading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`, 'm'));
  if (start < 0) return null;
  const lines = content.slice(start).split('\n').slice(1);
  const body = [];
  for (const line of lines) {
    if (/^##\s+/.test(line)) break;
    body.push(line);
  }
  return body.join('\n');
}

function sketchEntries(content) {
  const body = sectionBody(content, '## Acceptance sketch');
  if (body === null) return null;
  return body.split('\n').map((line) => line.trim()).filter(Boolean)
    .map((line) => line.replace(/^[-*+]\s+/, ''));
}

function occurrences(content, needle) {
  return content.split(needle).length - 1;
}

// Tracker body shape from issue #209: prose, its own acceptance section,
// then trailing prose under another heading.
const BODY_WITH_AC_SECTION = [
  'Tracker body prose line.',
  '',
  '## Acceptance criteria',
  '',
  '- First tracker criterion text',
  '- Second tracker criterion text',
  '',
  '## Notes from tracker',
  '',
  'Tracker trailing prose.'
].join('\n');
const BODY_ITEMS = ['First tracker criterion text', 'Second tracker criterion text'];

test('00139 AC1: duplicate body acceptance section appears only in the Acceptance sketch, stripped from Description', async (t) => {
  const { tmpDir } = setupWorkspace();
  t.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));

  // The real GitHub provider derives acceptanceCriteria from the body with
  // the shared extractor; mirror that wiring so both copies would exist.
  const imported = await importRemoteSpec({
    root: tmpDir,
    provider: 'github',
    id: '209',
    title: 'Duplicate acceptance section import',
    scmProvider: providerFor({
      title: 'Duplicate acceptance section import',
      description: BODY_WITH_AC_SECTION,
      acceptanceCriteria: extractAcceptanceCriteria(BODY_WITH_AC_SECTION)
    })
  });

  const content = fs.readFileSync(imported.filePath, 'utf8');
  assert.deepEqual(sketchEntries(content), BODY_ITEMS, 'tracker list lives in the Acceptance sketch');
  for (const item of BODY_ITEMS) {
    assert.equal(occurrences(content, item), 1, `tracker item appears exactly once: ${item}`);
  }
  const description = sectionBody(content, '## Description');
  assert.ok(description.includes('Tracker body prose line.'), 'prose before the section stays in Description');
  // The section after the stripped one keeps its heading and prose in the
  // file (the sectionBody helper stops Description at that next heading).
  assert.ok(content.includes('## Notes from tracker'), 'the heading after the stripped section is preserved');
  assert.equal(occurrences(content, 'Tracker trailing prose.'), 1, 'prose after the section stays in the prepared file');
  assert.doesNotMatch(description, /acceptance\s*criteria/i, 'no acceptance-criteria section remains embedded in Description');
  assert.doesNotMatch(description, /First tracker criterion text/, 'Description does not repeat the sketch list');
});

test('00139 AC1: synthesizeCanonicalSpec strips the body section from Description even with no explicit criteria', () => {
  const content = synthesizeCanonicalSpec({
    slug: '00139-prepared',
    title: 'Prepared duplicate-section draft',
    description: BODY_WITH_AC_SECTION,
    acceptanceCriteria: [],
    isTracker: true
  });

  assert.deepEqual(sketchEntries(content), BODY_ITEMS, 'items are extracted into the sketch, not lost with the stripped section');
  for (const item of BODY_ITEMS) {
    assert.equal(occurrences(content, item), 1, `tracker item appears exactly once: ${item}`);
  }
  assert.doesNotMatch(sectionBody(content, '## Description'), /acceptance\s*criteria/i);

  const plain = synthesizeCanonicalSpec({
    slug: '00139-plain',
    title: 'Prepared plain draft',
    description: 'Plain prose with no criteria section.',
    acceptanceCriteria: [],
    isTracker: true
  });
  assert.deepEqual(sketchEntries(plain), [], 'a body without a criteria section gets an empty sketch, no fabricated items');
  assert.ok(plain.includes('Plain prose with no criteria section.'), 'plain Description prose is preserved verbatim');
});

test('00139 AC2: -eed base verbs are preserved verbatim in the Acceptance sketch with no ensure-wrap', async (t) => {
  const { tmpDir } = setupWorkspace();
  t.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));

  const items = [
    'Proceed with the migration when the flag is on',
    'succeed even when the cache is cold'
  ];
  const imported = await importRemoteSpec({
    root: tmpDir,
    provider: 'github',
    id: '209',
    scmProvider: providerFor({
      title: 'Eed verb checklist',
      description: 'Tracker item with -eed base verbs in its checklist.',
      acceptanceCriteria: [...items]
    })
  });

  const content = fs.readFileSync(imported.filePath, 'utf8');
  assert.deepEqual(sketchEntries(content), items, '-eed base verbs stay verbatim, in source order');
  assert.doesNotMatch(content, /ensure\s+(proceed|succeed)/i, 'no ensure-wrapped criterion is emitted from an -eed base verb');
  assert.doesNotMatch(content, /shall\s+ensure/i, 'preparation emits no shall-ensure sentence');
  assert.doesNotMatch(content, /^- AC\d+:/m, 'preparation fabricates no authored criterion');
});

test('00139 AC3: unlisted response head stays verbatim unknown scaffold, never shall-spliced noun proof', async (t) => {
  const { tmpDir } = setupWorkspace();
  t.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));

  const imported = await importRemoteSpec({
    root: tmpDir,
    provider: 'github',
    id: '209',
    scmProvider: providerFor({
      title: 'Unlisted head checklist',
      description: 'Tracker item whose checklist head is not on any known verb list.',
      acceptanceCriteria: ['Rerun failed tests']
    })
  });

  const content = fs.readFileSync(imported.filePath, 'utf8');
  assert.deepEqual(sketchEntries(content), ['Rerun failed tests'], 'an unlisted head stays verbatim in the sketch (unknown scaffold content)');
  assert.doesNotMatch(content, /shall\s+rerun/i, 'the item is never spliced into a shall sentence');
  assert.doesNotMatch(content, /noun[- ]phrase/i, 'absence from a verb lexicon is never presented as noun-phrase proof');
  assert.doesNotMatch(content, /^- AC\d+:/m, 'no authored criterion is fabricated from the unknown head');
});

test('00139 AC4: bare negation Not applicable is never spliced into a shall sentence', async (t) => {
  const { tmpDir } = setupWorkspace();
  t.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));

  const imported = await importRemoteSpec({
    root: tmpDir,
    provider: 'github',
    id: '209',
    scmProvider: providerFor({
      title: 'Bare negation checklist',
      description: 'Tracker item with a bare negation checklist entry.',
      acceptanceCriteria: ['Not applicable']
    })
  });

  const content = fs.readFileSync(imported.filePath, 'utf8');
  assert.deepEqual(sketchEntries(content), ['Not applicable'], 'the bare negation stays verbatim in the sketch');
  assert.doesNotMatch(content, /shall[^\n]*not applicable/i, 'the bare negation never appears inside a shall sentence');
  assert.doesNotMatch(content, /^- AC\d+:/m, 'no authored criterion is fabricated from the bare negation');
});

// Simulate the refine authoring step (00131 split): replace the sketch with
// authored EARS criteria under the canonical heading. No hand dedup: the
// prepared file must not carry a second copy anywhere else.
function applyAuthoredCriteria(content, acLines) {
  const withoutSketch = content.replace(/^## Acceptance sketch\s*$[\s\S]*?(?=^##\s)/m, '');
  return withoutSketch.replace(
    /(^## Acceptance Criteria\s*$)[\s\S]*?(?=^##\s)/m,
    (heading) => `${heading}\n\n${acLines.join('\n')}\n\n`
  );
}

test('00139 AC5: refine-authored imported spec passes authoring validation without removing a duplicate block', async (t) => {
  const { tmpDir } = setupWorkspace();
  t.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));

  const imported = await importRemoteSpec({
    root: tmpDir,
    provider: 'github',
    id: '209',
    title: 'Duplicate acceptance section import',
    scmProvider: providerFor({
      title: 'Duplicate acceptance section import',
      description: BODY_WITH_AC_SECTION,
      acceptanceCriteria: extractAcceptanceCriteria(BODY_WITH_AC_SECTION)
    })
  });

  const prepared = fs.readFileSync(imported.filePath, 'utf8');
  for (const item of BODY_ITEMS) {
    assert.equal(occurrences(prepared, item), 1, `prepared draft holds one copy before authoring: ${item}`);
  }

  const authored = applyAuthoredCriteria(prepared, [
    '- AC1: When import prepares a specification from a tracker item, the system shall place the tracker list in the Acceptance sketch only.',
    '- AC2: When refine authoring completes, the system shall pass authoring validation.'
  ]);
  fs.writeFileSync(imported.filePath, authored, 'utf8');

  const result = validateFile(imported.filePath, { mode: 'authoring' });
  assert.equal(result.ok, true, `authored file passes without manual dedup: ${JSON.stringify(result.errors)}`);
  assert.deepEqual(result.acceptanceCriteria, ['AC1', 'AC2'], 'only the authored criteria remain');
});
