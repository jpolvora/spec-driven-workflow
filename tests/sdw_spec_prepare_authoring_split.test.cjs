'use strict';

// Spec 00131 (issue #194): sdw-spec import/new preparation is deterministic
// plumbing and content authoring belongs to the configured refine model.
// These tests pin the preparation/authoring split before it is implemented.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');

const {
  createNewSpec,
  importRemoteSpec,
  synthesizeCanonicalSpec
} = require('../skills/sdw-spec/scripts/spec_creator.cjs');
const { readIndex } = require('../skills/sdw-spec/scripts/spec_index.cjs');
const { validateFile } = require('../skills/sdw-spec/scripts/validate_spec.cjs');
const { syncIndex } = require('../skills/sdw-spec/scripts/spec_sync.cjs');
const sdwSpecCli = require('../skills/sdw-spec/scripts/sdw_spec.cjs');

const REPO_ROOT = path.join(__dirname, '..');

function setupWorkspace() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-spec-split-'));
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

// Tinged inputs: noun-phrase checklist items and pasted tracker prose that a
// deterministic script cannot turn into EARS requirements.
const CHECKLIST = [
  'Baseline table reproduced with a documented, rerunnable method',
  'Candidate F gated by prototype or desk check: records the decision and the fallback'
];

function sketchEntries(content) {
  const body = sectionBody(content, '## Acceptance sketch');
  if (body === null) return null;
  const lines = body.split('\n').map((line) => line.trim()).filter(Boolean);
  for (const line of lines) {
    assert.match(line, /^[-*+]\s+\S/, `Acceptance sketch entry must be a checklist item: "${line}"`);
  }
  return lines.map((line) => line.replace(/^[-*+]\s+/, ''));
}

function registryEntry(root, slug) {
  const { entries } = readIndex({ root });
  const entry = entries.find((row) => row.slug === slug || (row.prefix && slug.startsWith(row.prefix)));
  assert.ok(entry, `registry row exists for ${slug}`);
  return entry;
}

// Simulate the refine authoring step: the author replaces the sketch with EARS
// acceptance criteria in checklist order.
function applyAuthoredCriteria(content, acLines) {
  const withoutSketch = content.replace(/^## Acceptance sketch\s*$[\s\S]*?(?=^##\s)/m, '');
  return withoutSketch.replace(
    /(^## Acceptance Criteria\s*$)[\s\S]*?(?=^##\s)/m,
    (heading) => `${heading}\n\n${acLines.join('\n')}\n\n`
  );
}

test('00131 AC1: import preserves each source checklist item verbatim in the Acceptance sketch', async (t) => {
  const { tmpDir } = setupWorkspace();
  t.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));

  const imported = await importRemoteSpec({
    root: tmpDir,
    provider: 'github',
    id: '194',
    title: 'Checklist-style issue',
    scmProvider: providerFor({
      title: 'Checklist-style issue',
      description: 'Tracker item whose acceptance list is noun-phrase prose.',
      acceptanceCriteria: [...CHECKLIST]
    })
  });

  const content = fs.readFileSync(imported.filePath, 'utf8');
  assert.deepEqual(
    sketchEntries(content),
    CHECKLIST,
    'every source checklist item must be preserved verbatim, in checklist order'
  );
});

test('00131 AC1: new preserves each free-text checklist item verbatim in the Acceptance sketch', (t) => {
  const { tmpDir } = setupWorkspace();
  t.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));

  const created = createNewSpec([
    'Session management baseline',
    '- Support login endpoint returning signed JWT',
    '- Rotate refresh tokens on every use'
  ].join('\n'), { root: tmpDir, title: 'Session management' });

  const content = fs.readFileSync(created.filePath, 'utf8');
  assert.deepEqual(
    sketchEntries(content),
    ['Support login endpoint returning signed JWT', 'Rotate refresh tokens on every use'],
    'free-text checklist items must survive preparation verbatim'
  );
});

test('00131 AC1: numbered checklist items are preserved as sketch bullets on new and import surfaces', async (t) => {
  const { tmpDir } = setupWorkspace();
  t.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));

  const created = createNewSpec([
    'Numbered checklist draft',
    '1. First numbered item',
    '2) Second numbered item'
  ].join('\n'), { root: tmpDir, title: 'Numbered checklist draft' });
  assert.deepEqual(
    sketchEntries(fs.readFileSync(created.filePath, 'utf8')),
    ['First numbered item', 'Second numbered item'],
    'new preserves numbered items (list marker stripped, content kept) as sketch bullets'
  );

  const imported = await importRemoteSpec({
    root: tmpDir,
    provider: 'github',
    id: '194',
    scmProvider: providerFor({
      title: 'Numbered checklist import',
      description: 'Tracker checklist written as a numbered list.',
      acceptanceCriteria: ['1. First numbered item', '2. Second numbered item']
    })
  });
  assert.deepEqual(
    sketchEntries(fs.readFileSync(imported.filePath, 'utf8')),
    ['First numbered item', 'Second numbered item'],
    'import strips the numbered marker the same way, so both surfaces render identical sketches'
  );
});

test('00131 AC1: repeated preparation of the same source stays byte-identical in the sketch', async (t) => {
  const { tmpDir } = setupWorkspace();
  t.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));

  const options = {
    root: tmpDir,
    provider: 'github',
    id: '194',
    scmProvider: providerFor({
      title: 'Checklist-style issue',
      description: 'Deterministic re-import.',
      acceptanceCriteria: [...CHECKLIST]
    })
  };
  const first = await importRemoteSpec(options);
  const firstSketch = sketchEntries(fs.readFileSync(first.filePath, 'utf8'));
  assert.deepEqual(firstSketch, CHECKLIST, 'the first preparation preserves the source checklist');
  const second = await importRemoteSpec({ ...options, force: true });
  const secondSketch = sketchEntries(fs.readFileSync(second.filePath, 'utf8'));

  assert.deepEqual(secondSketch, firstSketch, 're-import is deterministic for identical source input');
});

test('00131 AC2: sdw-spec SKILL.md Step 2 dispatches acceptance authoring to the configured refine model', () => {
  const skill = fs.readFileSync(path.join(REPO_ROOT, 'skills', 'sdw-spec', 'SKILL.md'), 'utf8');
  const stepStart = skill.indexOf('2. **Author or Import New Specification**');
  const stepEnd = skill.indexOf('3. **Grill', stepStart);
  assert.ok(stepStart >= 0 && stepEnd > stepStart, 'SKILL.md Step 2 (import/new preparation) is locatable');
  const step2 = skill.slice(stepStart, stepEnd);

  assert.match(step2, /\bdispatch\w*\b/i, 'Step 2 must instruct the host to dispatch authoring');
  assert.match(step2, /\brefine\b/i, 'Step 2 must name the llmConfig refine role');
  assert.match(step2, /llmConfig/, 'Step 2 must reference llmConfig for the refine model/effort');
  assert.match(step2, /\bauthor(?:s|ing|ed)?\b/i, 'Step 2 must describe authoring work');
  assert.match(step2, /spec_standard\.md/, 'Step 2 must point the author at references/spec_standard.md');
  assert.match(step2, /Acceptance sketch/, 'Step 2 must name the prepared Acceptance sketch');

  const doneWhen = step2.split('\n').find((line) => line.includes('Done when:'));
  assert.ok(doneWhen, 'Step 2 carries a Done-when gate');
  assert.match(doneWhen, /refine authoring completed/i, 'Done-when requires refine authoring completed');
  assert.match(doneWhen, /validate_spec\.cjs --mode=authoring/, 'Done-when requires authoring validation');
  assert.match(doneWhen, /PASS.*only/i, 'Done-when records registry PASS only after validation');
  assert.match(doneWhen, /FAIL/, 'Done-when keeps the prepared draft at FAIL until then');
  assert.match(doneWhen, /Acceptance sketch/, 'Done-when keeps the verbatim sketch until authoring completes');
});

test('00131 AC3: preparation records FAIL and only authoring validation earns a PASS', async (t) => {
  const { tmpDir } = setupWorkspace();
  t.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));

  const imported = await importRemoteSpec({
    root: tmpDir,
    provider: 'github',
    id: '194',
    scmProvider: providerFor({
      title: 'Checklist-style issue',
      description: 'Prepared draft awaiting refine authoring.',
      acceptanceCriteria: [...CHECKLIST]
    })
  });

  assert.equal(
    registryEntry(tmpDir, imported.slug).validation,
    'FAIL',
    'a prepared sketch cannot be registered as PASS before authoring validation runs'
  );

  const authored = applyAuthoredCriteria(fs.readFileSync(imported.filePath, 'utf8'), [
    '- AC1: When a tracker checklist item is imported, the system shall preserve it verbatim in the Acceptance sketch.',
    '- AC2: When refine authoring completes, the system shall pass authoring validation.'
  ]);
  fs.writeFileSync(imported.filePath, authored, 'utf8');
  assert.equal(validateFile(imported.filePath, { mode: 'authoring' }).ok, true, 'the authored fixture passes authoring validation');

  syncIndex({ root: tmpDir });
  assert.equal(
    registryEntry(tmpDir, imported.slug).validation,
    'PASS',
    'the registry records PASS only after the authored specification passes authoring validation'
  );
});

test('00131 AC3: a malformed authored criterion keeps the registry at FAIL', async (t) => {
  const { tmpDir } = setupWorkspace();
  t.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));

  const imported = await importRemoteSpec({
    root: tmpDir,
    provider: 'github',
    id: '194',
    scmProvider: providerFor({
      title: 'Checklist-style issue',
      description: 'Authoring output that is not EARS.',
      acceptanceCriteria: [...CHECKLIST]
    })
  });

  assert.equal(
    registryEntry(tmpDir, imported.slug).validation,
    'FAIL',
    'preparation records FAIL before any authoring output exists'
  );

  const malformed = applyAuthoredCriteria(fs.readFileSync(imported.filePath, 'utf8'), [
    '- AC1: Baseline table reproduced with a documented, rerunnable method.'
  ]);
  fs.writeFileSync(imported.filePath, malformed, 'utf8');
  assert.equal(validateFile(imported.filePath, { mode: 'authoring' }).ok, false, 'non-EARS authoring fails authoring validation');

  syncIndex({ root: tmpDir });
  assert.equal(
    registryEntry(tmpDir, imported.slug).validation,
    'FAIL',
    'the registry keeps FAIL while the authored criteria fail authoring validation'
  );
});

test('00131 AC4: without refine authoring the source checklist stays verbatim and no criterion is fabricated', async (t) => {
  const { tmpDir } = setupWorkspace();
  t.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));

  const imported = await importRemoteSpec({
    root: tmpDir,
    provider: 'github',
    id: '194',
    scmProvider: providerFor({
      title: 'Checklist-style issue',
      description: 'Refine authoring unavailable; preparation output is final.',
      acceptanceCriteria: [...CHECKLIST]
    })
  });

  const content = fs.readFileSync(imported.filePath, 'utf8');
  assert.deepEqual(sketchEntries(content), CHECKLIST, 'the verbatim checklist is the fallback content');
  assert.doesNotMatch(content, /^- AC\d+:/m, 'preparation emits no fabricated acceptance criteria');
  assert.ok(
    !content.includes('The system shall baseline table reproduced'),
    'the old toEarsCriterion concatenation must be absent from the prepared specification'
  );
  assert.ok(
    !content.includes('The system shall candidate F gated by prototype'),
    'noun-phrase checklist items are never coerced into shall-form'
  );
  assert.equal(registryEntry(tmpDir, imported.slug).validation, 'FAIL', 'an unauthorized draft is not registered as PASS');
});

test('00131 AC4: a tracker item without acceptance criteria gets no fabricated default criterion', async (t) => {
  const { tmpDir } = setupWorkspace();
  t.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));

  const imported = await importRemoteSpec({
    root: tmpDir,
    provider: 'github',
    id: '195',
    scmProvider: providerFor({
      title: 'Issue without a checklist',
      description: 'No acceptance criteria on the tracker item.',
      acceptanceCriteria: []
    })
  });

  const content = fs.readFileSync(imported.filePath, 'utf8');
  assert.doesNotMatch(content, /^- AC\d+:/m, 'no default acceptance criterion is fabricated');
  assert.ok(
    !content.includes('The system shall deliver requirements for remote work item'),
    'the old default shall-form fallback is absent'
  );
});

test('00131 AC1-AC4: CLI new and import surfaces produce prepared drafts, not synthesized criteria', async (t) => {
  const { tmpDir, specsDir } = setupWorkspace();
  t.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));

  const code = await sdwSpecCli.cmdNew({
    target: 'CLI prepared draft\n- Checklist item preserved by the CLI',
    root: tmpDir,
    title: 'CLI prepared draft',
    type: 'feature',
    json: false
  });
  assert.equal(code, 0, 'sdw-spec new succeeds');
  const created = fs.readdirSync(specsDir).find((f) => f.endsWith('.md') && f !== 'index.specs.md');
  const createdContent = fs.readFileSync(path.join(specsDir, created), 'utf8');
  assert.deepEqual(sketchEntries(createdContent), ['Checklist item preserved by the CLI']);
  assert.doesNotMatch(createdContent, /^- AC\d+:/m);
  assert.equal(registryEntry(tmpDir, created.replace(/\.md$/, '')).validation, 'FAIL');

  const importCode = await sdwSpecCli.cmdImport({
    provider: 'github',
    id: '194',
    root: tmpDir,
    json: false,
    scmProvider: providerFor({
      title: 'CLI import checklist',
      description: 'Imported through the CLI surface.',
      acceptanceCriteria: [...CHECKLIST]
    })
  });
  assert.equal(importCode, 0, 'sdw-spec import succeeds');
  const importedFile = fs.readdirSync(specsDir).filter((f) => f.endsWith('.md') && f !== 'index.specs.md' && f !== created);
  assert.equal(importedFile.length, 1, 'the import wrote exactly one specification file');
  const importedContent = fs.readFileSync(path.join(specsDir, importedFile[0]), 'utf8');
  assert.deepEqual(sketchEntries(importedContent), CHECKLIST);
  assert.doesNotMatch(importedContent, /^- AC\d+:/m);
});

test('00131 input rejection: invalid inputs are rejected with descriptive errors', async (t) => {
  const { tmpDir } = setupWorkspace();
  t.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));

  assert.throws(
    () => createNewSpec('   ', { root: tmpDir }),
    /Input text or requirements description is required/,
    'empty free-text input is rejected descriptively'
  );
  assert.throws(
    () => createNewSpec('Invalid type demo', { root: tmpDir, type: 'enhancement' }),
    /Unrecognized specification type "enhancement". Allowed types:/,
    'an unrecognized specification type names the allowed values'
  );
  await assert.rejects(
    () => importRemoteSpec({ root: tmpDir, provider: 'github' }),
    /Item identifier \(--id <itemId>\) is required for import/,
    'import without an id is rejected descriptively'
  );

  const provider = providerFor({
    title: 'Duplicate import',
    description: 'Duplicate detection fixture.',
    acceptanceCriteria: [...CHECKLIST]
  });
  await importRemoteSpec({ root: tmpDir, provider: 'github', id: '200', scmProvider: provider });
  await assert.rejects(
    () => importRemoteSpec({ root: tmpDir, provider: 'github', id: '200', scmProvider: provider, force: false }),
    /already exists on disk.*Overwrite rejected without --force/,
    'a repeated import is rejected with a distinct overwrite error'
  );
});

test('00131 AC1: synthesizeCanonicalSpec emits an Acceptance sketch instead of EARS criteria', () => {
  const content = synthesizeCanonicalSpec({
    slug: '00099-prepared',
    title: 'Prepared sketch',
    description: 'Direct template fixture.',
    acceptanceCriteria: [...CHECKLIST],
    isTracker: true
  });

  assert.deepEqual(sketchEntries(content), CHECKLIST);
  assert.doesNotMatch(content, /^- AC\d+:/m, 'the canonical template no longer synthesizes AC lines from the checklist');
  assert.ok(
    content.includes('- Candidate F gated by prototype or desk check: records the decision and the fallback\n\n## Acceptance Criteria'),
    'a blank line separates the Acceptance sketch from the Acceptance Criteria heading'
  );
});
