'use strict';

// Spec 00104 (remote work item #134, AC1): constitution area inference must
// not misassign a specification to a keyword-family area by an incidental
// title word. Observed misassignments: a worker-provisioning spec whose long
// title ends in "credentials kept worker-local" folded into
// `sdw-security-checks`, and an MVP first-functional-version spec folded
// into `packaging`. Contract pinned here: a keyword-family word appearing
// only in a trailing/incidental clause of a long title, or only as letters
// inside a larger unrelated token, is not the specification's domain and
// must not assign that family area. Leading slug/title domain keywords
// still resolve to their family area, and stronger signals (Notes hint,
// subsystem directory, sdw-* token) still win over free-text keywords.
// Tests drive the sdw_project CLI as a black box against temporary
// projects; no production code is touched here.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const REPO_ROOT = path.resolve(__dirname, '..');
const PROJECT_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-project', 'scripts', 'sdw_project.cjs');

function makeProject(t, label) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), `sdw-00104-${label}-`));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  const config = {
    specsDir: '{projectRoot}/.sdw/specs',
    constitution: { enabled: true }
  };
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify(config, null, 2) + '\n', 'utf8');
  return { root, specsDir };
}

function writeSpec(specsDir, {
  prefix,
  suffix,
  title,
  summary,
  description,
  areaHint = null,
  subsystem = null
}) {
  const slug = `${prefix}-${suffix}`;
  const notes = [
    ...(areaHint ? [`- Area: ${areaHint}`] : []),
    ...(subsystem ? [`- Subsystem directory: ${subsystem}`] : [])
  ];
  const body = `---
id: "${prefix}"
slug: ${slug}
title: ${JSON.stringify(title)}
source: local
status: implemented
specDate: 2026-01-01
---

# ${title}

Goal: ${summary}
Why: ${description}
User-visible change: Spec-driven area inference routes the specification to its coarse area.
Scope: Area inference for the specification.
Out of scope: Unrelated implementation details.
Human-owned decisions: Area assignment follows the documented precedence.

## Implementation Plan

### Steps

1. Provide the behavior described by ${title}.
   Done when: \`node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>\` passes.

Exact files and symbols: skills/sdw-project/scripts/sdw_project.cjs.

### Acceptance Criteria

- AC1: The system shall provide the behavior described by ${title}.

### Invariants & Edge Cases

n/a because this is an area inference fixture.

### Negative scenarios

- A misassigned area fails the inference test.

### Validation commands

- \`node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>\`

## Notes

${notes.join('\n') ? notes.join('\n') + '\n' : ''}`;
  fs.writeFileSync(path.join(specsDir, `${slug}.md`), body, 'utf8');
  return { prefix, slug, title, specDate: '2026-01-01', status: 'completed' };
}

function writeRegistry(specsDir, rows) {
  const lines = [
    '# Specification Index',
    '',
    '## Specifications',
    '',
    '| Prefix | Slug | Title | Status | Priority | Source | Spec Date | Validation | Archival Date |',
    '|---|---|---|---|---|---|---|---|---|',
    ...rows.map((r) => `| ${r.prefix} | ${r.slug} | ${r.title} | ${r.status} | medium | local | ${r.specDate} | PASS | - |`),
    ''
  ];
  fs.writeFileSync(path.join(specsDir, 'index.specs.md'), lines.join('\n'), 'utf8');
}

function ledgerAreaBySlug(routerContent) {
  const areas = new Map();
  for (const line of routerContent.split(/\r?\n/)) {
    if (!/^\|\s*\d+\s*\|/.test(line)) continue;
    const cells = line.split('|').map((c) => c.trim());
    areas.set(cells[3], cells[5] || '');
  }
  return areas;
}

function bootstrapAreas(t, label, specs) {
  const { root, specsDir } = makeProject(t, label);
  const rows = specs.map((spec) => writeSpec(specsDir, spec));
  writeRegistry(specsDir, rows);
  const result = spawnSync(process.execPath, [PROJECT_SCRIPT, 'bootstrap', '--root', root], {
    cwd: root,
    encoding: 'utf8'
  });
  assert.equal(result.status, 0, `bootstrap must exit 0: ${result.stdout || ''}${result.stderr || ''}`);
  return { rows, areas: ledgerAreaBySlug(fs.readFileSync(path.join(specsDir, 'constitution.md'), 'utf8')) };
}

function specFor(prefix, suffix, title, extra = {}) {
  return {
    prefix,
    suffix,
    title,
    summary: `${title} summary lead.`,
    description: `${title} description body.`,
    ...extra
  };
}

test('AC1 (00104): incidental trailing credentials in a worker provisioning title does not fold into sdw-security-checks', (t) => {
  const { rows, areas } = bootstrapAreas(t, 'provisioning-credentials', [
    specFor(
      '00007',
      'worker-project-provisioning',
      'Worker project provisioning with credentials kept worker-local'
    )
  ]);
  const area = areas.get(rows[0].slug);
  assert.ok(area, `${rows[0].slug} is assigned exactly one area`);
  assert.equal(
    area,
    'general',
    'no family word in the leading phrase, so the documented fallback applies; the trailing "credentials" mention does not assign sdw-security-checks'
  );
});

test('AC1 (00104): incidental packaging words in an MVP title do not fold into packaging', (t) => {
  const { rows, areas } = bootstrapAreas(t, 'mvp-packaging', [
    specFor(
      '00008',
      'mvp-first-functional-version',
      'MVP first functional version with hybrid packaging for local install'
    )
  ]);
  const area = areas.get(rows[0].slug);
  assert.ok(area, `${rows[0].slug} is assigned exactly one area`);
  assert.equal(
    area,
    'general',
    'no family word in the leading phrase, so the documented fallback applies; the trailing hybrid/packaging/install mention does not assign packaging'
  );
});

test('AC1 (00104): a keyword seen only as letters inside a larger unrelated token does not assign the family area', (t) => {
  const { rows, areas } = bootstrapAreas(t, 'secretary-token', [
    specFor(
      '00009',
      'secretary-onboarding-workflow',
      'Secretary onboarding workflow for new hires'
    )
  ]);
  const area = areas.get(rows[0].slug);
  assert.ok(area, `${rows[0].slug} is assigned exactly one area`);
  assert.equal(
    area,
    'general',
    'no family word in the leading phrase, so the documented fallback applies; "secretary" is one unrelated token, not the tokenized domain word "secret"'
  );
});

test('AC1 (00104): a family word later in the leading phrase still assigns its family area', (t) => {
  const { rows, areas } = bootstrapAreas(t, 'late-leading-token', [
    specFor(
      '00080',
      'us-97-always-carry-the-scm-closing-refe',
      'Always carry the SCM closing reference for specs imported from a provider'
    ),
    specFor(
      '00031',
      'sdw-delivery-records-retro-learning-lifecycle',
      'SDW Delivery Records, Retrospective, Learning Loop, and Prompt-Task Lifecycle'
    ),
    specFor(
      '00051',
      'issue-linkage-imported-scm-issues-close-',
      'issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id'
    ),
    specFor(
      '00092',
      'sdw-static-site-github-pages',
      'SDW static presentation site (GitHub Pages) mirroring workflow-skills'
    )
  ]);
  assert.equal(areas.get(rows[0].slug), 'scm', '"scm" is the fourth token of the leading title phrase, after the us-97 slug filler');
  assert.equal(areas.get(rows[1].slug), 'sdw-retro', '"retrospective" is a later token of the leading title phrase');
  assert.equal(areas.get(rows[2].slug), 'scm', '"scm" is the fourth token of the leading title phrase');
  assert.equal(areas.get(rows[3].slug), 'scm', '"github" is a later token of the leading slug/title phrase');
});

test('AC1 (00104): a leading security domain keyword still folds into sdw-security-checks', (t) => {
  const { rows, areas } = bootstrapAreas(t, 'security-lead', [
    specFor('00015', 'security-delta-checks', 'Security delta checks')
  ]);
  assert.equal(areas.get(rows[0].slug), 'sdw-security-checks');
});

test('AC1 (00104): a leading packaging domain keyword still folds into packaging', (t) => {
  const { rows, areas } = bootstrapAreas(t, 'packaging-lead', [
    specFor('00016', 'packaging-installer-bundles', 'Packaging installer bundles')
  ]);
  assert.equal(areas.get(rows[0].slug), 'packaging');
});

test('AC1 (00104): a Notes area hint beats an incidental title keyword', (t) => {
  const { rows, areas } = bootstrapAreas(t, 'hint-beats-keyword', [
    specFor(
      '00017',
      'worker-project-provisioning',
      'Worker project provisioning with credentials kept worker-local',
      { areaHint: 'worker' }
    )
  ]);
  assert.equal(areas.get(rows[0].slug), 'worker');
});

test('AC1 (00104): a subsystem directory beats an incidental title keyword', (t) => {
  const { rows, areas } = bootstrapAreas(t, 'subsystem-beats-keyword', [
    specFor(
      '00018',
      'worker-project-provisioning',
      'Worker project provisioning with credentials kept worker-local',
      { subsystem: 'worker-runtime' }
    )
  ]);
  assert.equal(areas.get(rows[0].slug), 'worker-runtime');
});

test('AC1 (00104): an sdw-* slug token beats an incidental title keyword', (t) => {
  const { rows, areas } = bootstrapAreas(t, 'token-beats-keyword', [
    specFor(
      '00019',
      'sdw-run-worker-provisioning',
      'Worker provisioning with credentials kept worker-local'
    )
  ]);
  assert.equal(areas.get(rows[0].slug), 'sdw-run');
});
