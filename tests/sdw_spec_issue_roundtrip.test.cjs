'use strict';

// 00172-a AC3 (Test Authoring, Core Logic & Foundation).
// TDD RED: importRemoteSpec() currently regenerates a fresh dual-layer
// scaffold from item.description / item.acceptanceCriteria, so an authored
// SCM issue body loses its Part 1 narrative and its Part 2 criterion
// count, order, and wording. Every assertion below pins the round-trip
// preservation this split must deliver.
//
// Contract handed to task-1-impl:
// - `gh issue view` returns the authored dual-layer body as item.description;
//   this fixture feeds that exact shape through a fake provider.
// - importRemoteSpec() must preserve an already-dual-layer body, adding only
//   the normal import envelope (frontmatter + registry row), then pass
//   authoring validation on the dual-layer path.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
const { importRemoteSpec, createRemoteIssue } = require('../skills/sdw-spec/scripts/spec_creator.cjs');
const validateSpec = require('../skills/sdw-spec/scripts/validate_spec.cjs');
const { validate } = validateSpec;
const { extractAcceptanceCriteria } = require('../skills/sdw-spec/scripts/providers/base.cjs');

const NARRATIVE_LINES = [
  'Goal: Preserve the authored human-area narrative verbatim through SCM issue import.',
  'Why: Rework after import wastes a review round and loses reviewer intent.',
  'User-visible change: Authors see the same canonical areas in an issue and a local spec.',
  'Scope: SCM issue authoring and later import of that issue.',
  'Out of scope: Auto-importing a created issue; free-form issues keep their import behavior.',
  'Human-owned decisions: The canonical heading and Implementation Plan criterion order stay authoritative.',
];
const EXPECTED_ACS = [
  '- AC1: The system shall preserve the first authored criterion verbatim.',
  '- AC2: When the issue body is imported, the system shall keep the second criterion in position two.',
  '- AC3: The system shall retain the third criterion wording without paraphrase.',
];

// The body as `gh issue view --json body` would return for an issue authored
// through the new SCM path. No frontmatter: the importer adds that envelope.
function authoredIssueBody(acs = EXPECTED_ACS) {
  return `# Round trip issue fixture

${NARRATIVE_LINES.join('\n')}

## Description

The issue body is authored once and imported later without rewriting its narrative.

### Design Intent

One shared canonical format for local specs and SCM issues.

## Implementation Plan

### Prior Work Sweep

Reviewed existing canonical spec authoring before drafting this fixture.

### Steps

1. Build the SCM issue body from the existing canonical scaffold.
   Done when: the title-led H1 and Implementation Plan headings are present in order.
2. Validate the body in authoring mode before any remote call.
   Done when: a near-miss marker fails closed with the canonical validation error.

Exact files and symbols: skills/sdw-spec/scripts/spec_creator.cjs synthesizeCanonicalSpec(), skills/sdw-spec/scripts/validate_spec.cjs validate().

### Acceptance Criteria

${acs.join('\n')}

### Invariants & Edge Cases

- Producers: the SCM issue create path and the authored issue body.
- Consumers: sdw-spec import and the authoring validator.
- Ordering keys: Implementation Plan checklist order is preserved verbatim through import.
- Legacy data: pre-change specs and free-form issues keep their import behavior.
- Multi-attempt and failure-after-success sequences: a refused create leaves no remote item and can be retried.

### Negative scenarios

- A near-miss marker is refused with area-malformed before creation. (AC1)
- A missing plan heading is refused with plan-missing before creation. (AC1)

### Validation commands

- \`node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>\`

## Out of Scope

| Feature | Reason |
|---------|--------|
| Auto-import | Import stays an explicit later step |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Canonical reuse | Reuse the existing canonical spec format | One format avoids rework | y |

## Invariants & Edge Cases

- Producers: the SCM issue create path and the authored issue body.
- Consumers: sdw-spec import and the authoring validator.
- Ordering keys: Implementation Plan checklist order is preserved verbatim through import.
- Legacy data: pre-change specs and free-form issues keep their import behavior.
- Multi-attempt and failure-after-success sequences: a refused create leaves no remote item and can be retried.

## Memory Reconciliation

- Consulted: the canonical spec authoring standard.
- Fixed by this spec: n/a because this is a round-trip fixture.
- Not fixed: n/a because no defect is asserted by the fixture.
`;
}
function makeRepo(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), '00172-roundtrip-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  sdwConfig.cmdInit({ root, force: true });
  const cfgPath = path.join(root, '.sdw', 'config.json');
  const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  cfg.scmProvider = 'github';
  fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2), 'utf8');
  return root;
}

function fakeIssueProvider(body, title = 'Round trip issue fixture') {
  return {
    async fetchWorkItem() {
      return {
        id: '42',
        title,
        description: body,
        acceptanceCriteria: extractAcceptanceCriteria(body),
        source: 'github',
        repo: 'jpolvora/spec-driven-workflow',
        url: 'https://github.com/jpolvora/spec-driven-workflow/issues/42',
        state: 'open',
        tags: [],
      };
    },
    async createWorkItem() {
      throw new Error('createWorkItem must not be called by import.');
    },
  };
}

async function importBody(t, body, root = makeRepo(t), title = 'Round trip issue fixture') {
  const imported = await importRemoteSpec({
    root,
    id: '42',
    provider: 'github',
    scmProvider: fakeIssueProvider(body, title),
  });
  return { imported, content: fs.readFileSync(imported.filePath, 'utf8') };
}

function humanArea(content) {
  const withoutFm = String(content || '').replace(/^---\s*\n[\s\S]*?\n---\s*\n?/, '');
  const h1 = withoutFm.match(/^#\s+.+$/m);
  assert.ok(h1, 'canonical H1 title is present');
  const afterH1 = withoutFm.slice(h1.index + h1[0].length);
  const planIndex = afterH1.indexOf('\n## Implementation Plan\n');
  assert.ok(planIndex >= 0, 'canonical ## Implementation Plan heading is present');
  return afterH1.slice(0, planIndex);
}
function acLines(content) {
  return content.match(/^- AC\d+:[^\r\n]*$/gm) || [];
}

// Sanity: the authored issue body becomes authoring-valid once the importer
// adds only its frontmatter envelope. If this fails the fixture itself is
// wrong, not the implementation under test.
test('00172 AC3 fixture: authored issue body is canonical with the import envelope', () => {
  const envelope = `---\nid: "42"\nslug: 00172-us-42-round-trip\ntitle: "Round trip issue fixture"\nsource: github\nsourceIssue: "42"\nsourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/42\ntype: feature\nstatus: draft\nspecDate: 2026-12-15\n---\n\n`;
  const res = validate(envelope + authoredIssueBody(), { mode: 'authoring' });
  assert.equal(res.ok, true, `fixture must be authoring-valid after the envelope: ${JSON.stringify(res.errors)}`);
  assert.equal(res.format, 'canonical', 'fixture reads exactly "canonical"');
});

test('00172 AC3: import preserves the human-area narrative verbatim', async (t) => {
  const body = authoredIssueBody();
  const { content } = await importBody(t, body);

  const authoredP1 = humanArea(body).trim();
  const importedP1 = humanArea(content).trim();
  assert.equal(importedP1, authoredP1, 'human-area prose must survive import verbatim, not be replaced by a scaffold summary');
  for (const line of NARRATIVE_LINES) {
    assert.ok(importedP1.includes(line), `human area must keep the authored line verbatim: ${line}`);
  }
  assert.ok(!importedP1.includes('Goal: Deliver '), 'import must not substitute the generic canonical-scaffold narrative');
});

test('00172 AC3: import preserves Implementation Plan acceptance-criteria count, order, and wording', async (t) => {
  const body = authoredIssueBody();
  const { content } = await importBody(t, body);

  assert.deepEqual(acLines(content), EXPECTED_ACS, 'plan-area ACs must keep exact count, order, and wording');
  assert.equal(acLines(content).length, 3, 'the plan must carry exactly the three authored criteria, no fabricated extras');
  assert.ok(!acLines(content).some((l) => /^- AC4:/.test(l)), 'import must not invent a fourth criterion');
  assert.deepEqual(extractAcceptanceCriteria(content), EXPECTED_ACS.map((l) => l.replace(/^- AC\d+:\s*/, '')), 'extracted ACs must match the authored text verbatim');
});

test('00172 AC3: imported issue passes authoring validation on the canonical path', async (t) => {
  const { content } = await importBody(t, authoredIssueBody());
  const res = validate(content, { mode: 'authoring' });
  assert.equal(res.format, 'canonical', 'the imported spec must read exactly "canonical"');
  assert.equal(res.ok, true, `imported spec must pass authoring validation: ${JSON.stringify(res.errors)}`);
  assert.deepEqual(res.errors, [], 'no authoring error may remain after the import envelope');
});

// Remediation (judge AC3): a body produced through the active structured
// create path (the same builder the router delegates to) must import as an
// authoring-valid dual-layer spec preserving narrative and criteria.
test('00172 AC3 remediation: import of a shared-path-created body passes authoring and preserves criteria', async (t) => {
  const calls = [];
  const createRoot = makeRepo(t);
  const structuredAcs = [
    'The system shall preserve the first shared-path criterion verbatim.',
    'When the shared-path body is imported, the system shall keep the second criterion in position two.',
  ];
  await createRemoteIssue({
    root: createRoot,
    title: 'Shared path round trip fixture',
    provider: 'github',
    description: 'Body rendered by the shared structured create path.',
    goal: 'Prove the shared-path body imports without rework.',
    why: 'An issue written through the new path must import as a valid spec.',
    userVisibleChange: 'Importers see the same two areas authored at creation.',
    scope: 'The shared create path and later import of that issue.',
    outOfScope: 'Auto-importing a created issue at creation time.',
    humanOwnedDecisions: 'The pinned area headings stay authoritative.',
    steps: [
      { text: 'Render the body through the shared scaffold.', doneWhen: 'authoring validation passes.' },
    ],
    acceptanceCriteria: structuredAcs,
    scmProvider: {
      async createWorkItem(options) {
        calls.push(options);
        return { id: '43', title: options.title, url: 'https://github.com/org/repo/issues/43', state: 'open' };
      },
    },
  });
  assert.equal(calls.length, 1, 'shared-path creation reaches the provider once');
  const createdBody = calls[0].body;
  assert.equal(validate(createdBody, { mode: 'authoring' }).ok, true, 'created body itself passes authoring');

  const { content } = await importBody(t, createdBody, undefined, 'Shared path round trip fixture');
  const res = validate(content, { mode: 'authoring' });
  assert.equal(res.format, 'canonical', 'imported shared-path spec reads exactly "canonical"');
  assert.equal(res.ok, true, `imported shared-path spec must pass authoring: ${JSON.stringify(res.errors)}`);
  assert.deepEqual(
    acLines(content),
    structuredAcs.map((text, i) => `- AC${i + 1}: ${text}`),
    'import preserves shared-path criteria count, order, and wording'
  );
  const importedP1 = humanArea(content);
  assert.ok(importedP1.includes('Goal: Prove the shared-path body imports without rework.'), 'import preserves the authored human-area goal');
  assert.ok(importedP1.includes('Why: An issue written through the new path must import as a valid spec.'), 'import preserves the authored human-area why');
});

test('00172 AC3 multi-attempt: repeated imports preserve the same narrative and criteria', async (t) => {
  const body = authoredIssueBody();
  const first = await importBody(t, body);
  const second = await importBody(t, body);

  assert.equal(humanArea(first.content), humanArea(second.content), 'repeated imports must preserve identical human-area prose');
  assert.deepEqual(acLines(first.content), acLines(second.content), 'repeated imports must preserve identical plan-area criteria');
  assert.deepEqual(acLines(first.content), EXPECTED_ACS, 'both attempts pin the authored criteria, never a regeneration');
});

test('00172 AC3 failure-after-success: a refused second import leaves the first spec byte-identical', async (t) => {
  const root = makeRepo(t);
  const body = authoredIssueBody();
  const { content } = await importBody(t, body, root);
  const pathToFirst = path.join(root, '.sdw', 'specs');

  await assert.rejects(
    () => importRemoteSpec({ root, id: '42', provider: 'github', scmProvider: fakeIssueProvider(body) }),
    /already exists on disk/,
    'a second import without --force keeps failing closed'
  );

  const files = fs.readdirSync(pathToFirst).filter((f) => f.endsWith('.md') && f !== 'index.specs.md');
  assert.equal(files.length, 1, 'the refused retry must add no second specification');
  const after = fs.readFileSync(path.join(pathToFirst, files[0]), 'utf8');
  assert.equal(after, content, 'the failed retry must leave the successful import byte-identical');
});

// Spec 00185: title derivation in the body-file issue-create path. The
// provider captures the exact options passed to createWorkItem, so these pin
// the precedence chain: explicit title, then body H1, then "SCM issue".
test('00185 AC1: body H1 becomes the remote title when no explicit title is supplied', async (t) => {
  const calls = [];
  await createRemoteIssue({
    root: makeRepo(t),
    provider: 'github',
    body: authoredIssueBody(),
    scmProvider: {
      async createWorkItem(options) {
        calls.push(options);
        return { id: '44', title: options.title, url: 'https://github.com/org/repo/issues/44', state: 'open' };
      },
    },
  });
  assert.equal(calls.length, 1, 'body-file creation reaches the provider exactly once');
  assert.equal(calls[0].title, 'Round trip issue fixture', 'remote title is the trimmed body H1 text');
});

test('00185 AC2: explicit title overrides the body H1', async (t) => {
  const calls = [];
  await createRemoteIssue({
    root: makeRepo(t),
    provider: 'github',
    body: authoredIssueBody(),
    title: 'Explicit wins',
    scmProvider: {
      async createWorkItem(options) {
        calls.push(options);
        return { id: '45', title: options.title, url: 'https://github.com/org/repo/issues/45', state: 'open' };
      },
    },
  });
  assert.equal(calls.length, 1, 'explicit-title creation reaches the provider exactly once');
  assert.equal(calls[0].title, 'Explicit wins', 'explicit title wins over the body H1');
});

test('00185 AC3: structured create without a title keeps the SCM issue fallback', async (t) => {
  const calls = [];
  await createRemoteIssue({
    root: makeRepo(t),
    provider: 'github',
    description: 'Body rendered by the shared structured create path.',
    goal: 'Prove the shared-path body imports without rework.',
    why: 'An issue written through the new path must import as a valid spec.',
    userVisibleChange: 'Importers see the same two areas authored at creation.',
    scope: 'The shared create path and later import of that issue.',
    outOfScope: 'Auto-importing a created issue at creation time.',
    humanOwnedDecisions: 'The pinned area headings stay authoritative.',
    steps: [
      { text: 'Render the body through the shared scaffold.', doneWhen: 'authoring validation passes.' },
    ],
    acceptanceCriteria: [
      'The system shall preserve the first shared-path criterion verbatim.',
      'When the shared-path body is imported, the system shall keep the second criterion in position two.',
    ],
    scmProvider: {
      async createWorkItem(options) {
        calls.push(options);
        return { id: '46', title: options.title, url: 'https://github.com/org/repo/issues/46', state: 'open' };
      },
    },
  });
  assert.equal(calls.length, 1, 'structured creation reaches the provider exactly once');
  assert.equal(calls[0].title, 'SCM issue', 'no explicit title and no body H1 keep the fallback title');

  await t.test('00459 AC3: structured create renders **Priority:** for valid levels and omits marker when absent', async () => {
    const baseInput = {
      description: 'Body rendered by the shared structured create path.',
      goal: 'Render the optional priority marker only when requested.',
      why: 'Verification follow-ups carry priority while other issues may omit it.',
      userVisibleChange: 'Created issues show **Priority:** <level> only when supplied.',
      scope: 'Issue creation priority marker rendering.',
      outOfScope: 'Batch loop queue ordering.',
      humanOwnedDecisions: 'Levels are low, mid, high, and urgent.',
      steps: [
        { text: 'Render the body through the shared scaffold.', doneWhen: 'authoring validation passes.' },
      ],
      acceptanceCriteria: [
        'The system shall preserve the optional priority marker when supplied.',
      ],
    };

    for (const level of ['low', 'mid', 'high', 'urgent']) {
      const levelCalls = [];
      await createRemoteIssue({
        ...baseInput,
        root: makeRepo(t),
        provider: 'github',
        title: `Structured priority ${level}`,
        priority: level,
        scmProvider: {
          async createWorkItem(options) {
            levelCalls.push(options);
            return { id: '460', title: options.title, url: 'https://github.com/org/repo/issues/460', state: 'open' };
          },
        },
      });
      assert.equal(levelCalls.length, 1, `structured create for priority=${level} reaches the provider once`);
      assert.match(humanArea(levelCalls[0].body), new RegExp(`^\\*\\*Priority:\\*\\*\\s*${level}\\s*$`, 'm'), `Area 1 must render **Priority:** ${level}`);
    }

    const omittedCalls = [];
    await createRemoteIssue({
      ...baseInput,
      root: makeRepo(t),
      provider: 'github',
      title: 'Structured priority omitted',
      scmProvider: {
        async createWorkItem(options) {
          omittedCalls.push(options);
          return { id: '461', title: options.title, url: 'https://github.com/org/repo/issues/461', state: 'open' };
        },
      },
    });
    assert.equal(omittedCalls.length, 1, 'structured create without priority reaches the provider once');
    assert.doesNotMatch(omittedCalls[0].body, /\*\*Priority:\*\*/i, 'omitted priority must leave **Priority:** marker absent');
  });

  await t.test('00459 AC3: body-file create preserves a valid **Priority:** marker and leaves it absent when omitted', async () => {
    const validMarkerBody = authoredIssueBody().replace(
      /^# Round trip issue fixture\n/m,
      '# Round trip issue fixture\n\n**Priority:** urgent\n'
    );
    const markerCalls = [];
    await createRemoteIssue({
      root: makeRepo(t),
      provider: 'github',
      body: validMarkerBody,
      scmProvider: {
        async createWorkItem(options) {
          markerCalls.push(options);
          return { id: '462', title: options.title, url: 'https://github.com/org/repo/issues/462', state: 'open' };
        },
      },
    });
    assert.equal(markerCalls.length, 1, 'body with valid **Priority:** marker reaches the provider once');
    assert.match(humanArea(markerCalls[0].body), /^\*\*Priority:\*\*\s*urgent\s*$/m, 'valid **Priority:** marker must be preserved in Area 1');

    const absentCalls = [];
    await createRemoteIssue({
      root: makeRepo(t),
      provider: 'github',
      body: authoredIssueBody(),
      scmProvider: {
        async createWorkItem(options) {
          absentCalls.push(options);
          return { id: '463', title: options.title, url: 'https://github.com/org/repo/issues/463', state: 'open' };
        },
      },
    });
    assert.equal(absentCalls.length, 1, 'body without **Priority:** marker reaches the provider once');
    assert.doesNotMatch(absentCalls[0].body, /\*\*Priority:\*\*/i, 'body without marker must keep **Priority:** absent');
  });
});

test('00185 AC3: body with only a deeper heading is refused before any provider call', async (t) => {
  const calls = [];
  const deeperHeadingBody = authoredIssueBody().replace(/^# Round trip issue fixture/m, '## Round trip issue fixture');
  await assert.rejects(
    () => createRemoteIssue({
      root: makeRepo(t),
      provider: 'github',
      body: deeperHeadingBody,
      scmProvider: {
        async createWorkItem(options) {
          calls.push(options);
          return { id: '47', title: options.title, url: 'https://github.com/org/repo/issues/47', state: 'open' };
        },
      },
    }),
    /title-missing/,
    'a body whose first heading is not an H1 is refused before any provider call'
  );
  assert.equal(calls.length, 0, 'a deeper heading is never promoted and no remote item is created');

  await t.test('00459 AC3 & NS3: structured priority critical or medium fails before any provider call naming allowed levels', async () => {
    for (const invalid of ['critical', 'medium']) {
      const invalidCalls = [];
      let caught = null;
      try {
        await createRemoteIssue({
          root: makeRepo(t),
          provider: 'github',
          title: `Invalid structured priority ${invalid}`,
          priority: invalid,
          description: 'Body rendered by the shared structured create path.',
          goal: 'Refuse invalid priority before any provider call.',
          why: 'Invalid levels must fail closed.',
          userVisibleChange: 'Creation fails naming low, mid, high, and urgent.',
          scope: 'Issue create validation.',
          outOfScope: 'Remote mutation.',
          humanOwnedDecisions: 'Closed four-level scale.',
          steps: [{ text: 'Validate priority.', doneWhen: 'invalid priority is refused.' }],
          acceptanceCriteria: ['The system shall refuse unknown priority levels before any provider call.'],
          scmProvider: {
            async createWorkItem(options) {
              invalidCalls.push(options);
              return { id: '470', title: options.title, url: 'https://github.com/org/repo/issues/470', state: 'open' };
            },
          },
        });
      } catch (err) {
        caught = err;
      }
      assert.ok(caught, `structured priority "${invalid}" must reject`);
      assert.match(caught.message, /priority/i, `error for "${invalid}" must mention priority`);
      for (const allowed of ['low', 'mid', 'high', 'urgent']) {
        assert.match(caught.message, new RegExp(`\\b${allowed}\\b`), `error for "${invalid}" must name "${allowed}"`);
      }
      assert.equal(invalidCalls.length, 0, `no provider call may happen for structured priority "${invalid}"`);
    }
  });

  await t.test('00459 AC3 & NS3: body marker **Priority:** critical or medium fails before any provider call naming allowed levels', async () => {
    for (const invalid of ['critical', 'medium']) {
      const badBody = authoredIssueBody().replace(
        /^# Round trip issue fixture\n/m,
        `# Round trip issue fixture\n\n**Priority:** ${invalid}\n`
      );
      const invalidCalls = [];
      let caught = null;
      try {
        await createRemoteIssue({
          root: makeRepo(t),
          provider: 'github',
          body: badBody,
          scmProvider: {
            async createWorkItem(options) {
              invalidCalls.push(options);
              return { id: '471', title: options.title, url: 'https://github.com/org/repo/issues/471', state: 'open' };
            },
          },
        });
      } catch (err) {
        caught = err;
      }
      assert.ok(caught, `body marker **Priority:** ${invalid} must reject`);
      assert.match(caught.message, /priority/i, `error for marker "${invalid}" must mention priority`);
      for (const allowed of ['low', 'mid', 'high', 'urgent']) {
        assert.match(caught.message, new RegExp(`\\b${allowed}\\b`), `error for marker "${invalid}" must name "${allowed}"`);
      }
      assert.equal(invalidCalls.length, 0, `no provider call may happen for body marker "${invalid}"`);
    }

    // Verify CLI surface fails on invalid structured priority and body marker before provider resolution.
    const cli = path.join(__dirname, '..', 'skills', 'sdw-spec', 'scripts', 'sdw_spec.cjs');
    const root = makeRepo(t);
    const inputPath = path.join(root, 'bad-priority.json');
    fs.writeFileSync(inputPath, JSON.stringify({
      title: 'CLI invalid priority',
      priority: 'critical',
      description: 'Structured CLI input with invalid priority.',
      goal: 'Fail before provider resolution.',
      why: 'Closed four-level scale.',
      userVisibleChange: 'CLI exits non-zero naming allowed levels.',
      scope: 'Issue create CLI.',
      outOfScope: 'Remote mutation.',
      humanOwnedDecisions: 'Closed four-level scale.',
      steps: [{ text: 'Validate priority.', doneWhen: 'invalid value is rejected.' }],
      acceptanceCriteria: ['The system shall refuse unknown priority levels before any provider call.'],
    }), 'utf8');
    const inputRun = spawnSync(process.execPath, [cli, 'issue', 'create', '--input', inputPath, '--root', root, '--json'], { encoding: 'utf8' });
    assert.notEqual(inputRun.status, 0, 'CLI issue create with --input priority: critical must exit non-zero');
    const inputOut = `${inputRun.stdout || ''}\n${inputRun.stderr || ''}`;
    for (const allowed of ['low', 'mid', 'high', 'urgent']) {
      assert.match(inputOut, new RegExp(`\\b${allowed}\\b`), `CLI error for input priority critical must name "${allowed}"`);
    }

    const bodyPath = path.join(root, 'bad-marker.md');
    fs.writeFileSync(bodyPath, authoredIssueBody().replace(
      /^# Round trip issue fixture\n/m,
      '# Round trip issue fixture\n\n**Priority:** critical\n'
    ), 'utf8');
    const bodyRun = spawnSync(process.execPath, [cli, 'issue', 'create', '--body-file', bodyPath, '--root', root, '--json'], { encoding: 'utf8' });
    assert.notEqual(bodyRun.status, 0, 'CLI issue create with --body-file **Priority:** critical must exit non-zero');
    const bodyOut = `${bodyRun.stdout || ''}\n${bodyRun.stderr || ''}`;
    for (const allowed of ['low', 'mid', 'high', 'urgent']) {
      assert.match(bodyOut, new RegExp(`\\b${allowed}\\b`), `CLI error for body marker critical must name "${allowed}"`);
    }
  });
});
