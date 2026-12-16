'use strict';

// 00166 Task 3 (Test Authoring: Constitution Body Independence).
// AC18-AC21 and AC24 pin agent-state bookkeeping, bootstrap preservation,
// check drift/warnings, the advisory spec-validation warning, and code
// evidence from constitution-declared surfaces. These are TDD RED assertions
// driven through the sdw-project CLI on hermetic temp projects.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const REPO_ROOT = path.resolve(__dirname, '..');
const PROJECT_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-project', 'scripts', 'sdw_project.cjs');

function makeProject(t, label) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), `00166-ac18-${label}-`));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const specsDir = path.join(root, '.sdw', 'specs');
  const areasDir = path.join(specsDir, 'constitution');
  fs.mkdirSync(specsDir, { recursive: true });
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
    specsDir: '{projectRoot}/.sdw/specs',
    constitution: { enabled: true, splitLines: 1 }
  }, null, 2) + '\n', 'utf8');
  return { root, specsDir, areasDir, router: path.join(specsDir, 'constitution.md') };
}

function runProject(root, subcommand, args = []) {
  return spawnSync(process.execPath, [PROJECT_SCRIPT, subcommand, '--root', root, ...args], {
    cwd: root, encoding: 'utf8'
  });
}

function output(proc) { return `${proc.stdout || ''}${proc.stderr || ''}`; }

function jsonCheck(root, args = []) {
  const proc = runProject(root, 'check', ['--json', ...args]);
  let parsed = null;
  try { parsed = JSON.parse(proc.stdout); } catch { /* no JSON */ }
  return { proc, parsed };
}

function writeCanonicalSpec(specsDir, { prefix = '00001', suffix, title, area, token }) {
  const slug = `${prefix}-${suffix}`;
  const body = [
    '---', `id: "${prefix}"`, `slug: ${slug}`, `title: ${JSON.stringify(title)}`,
    'source: local', 'status: implemented', 'specDate: 2026-01-01', '---', '',
    `# ${title}`, '',
    `Goal: ${token} is the delivered behavior of this area.`, '',
    '## Implementation Plan', '',
    '### Steps', '',
    '1. Deliver the behavior.', '   Done when: the behavior is observable.', '',
    `- AC1: The system shall expose ${token}.`, '',
    `- Area: ${area}`, ''
  ].join('\n');
  fs.writeFileSync(path.join(specsDir, `${slug}.md`), body, 'utf8');
  return { slug, title, area, prefix };
}

function writeLegacySpec(specsDir, { prefix = '00001', suffix, title, area }) {
  const slug = `${prefix}-${suffix}`;
  const body = [
    '---', `id: "${prefix}"`, `slug: ${slug}`, `title: ${JSON.stringify(title)}`,
    'source: local', 'status: implemented', 'specDate: 2026-01-01', '---', '',
    `# Specification — ${title}`, '',
    '## Summary', '', `${title} keeps its legacy summary.`, '',
    '## Description', '', `- The system shall provide ${title}.`, '',
    '## Acceptance Criteria', '', `- AC1: The system shall provide ${title}.`, '',
    '## Notes', '', `- Area: ${area}`, ''
  ].join('\n');
  fs.writeFileSync(path.join(specsDir, `${slug}.md`), body, 'utf8');
  return { slug, title, area, prefix };
}

function areaFile(area, { prose = '', sections = '', agentState = false, title = 'Fixture feature' }) {
  const features = `## Delivered features\n\n| Prefix | Feature |\n|---|---|\n| 00001 | ${title} |\n`;
  const framed = agentState
    ? `<!-- sdw-constitution:agent-state area:${area} -->\n## Current state\n\n${prose}\n\n${sections}${sections ? '\n' : ''}<!-- /sdw-constitution:agent-state -->\n\n${features}`
    : `## Current state\n\n${prose}\n\n${sections}${sections ? '\n' : ''}${features}`;
  return `# Area — ${area}\n<!-- sdw-constitution:managed area:${area} -->\n${framed}<!-- /sdw-constitution:managed -->\n`;
}

function writeBundle(p, { areas, ledger = true, architecture = true }) {
  const areaRows = areas.map((a) => `| ${a.area} | ${a.summary || ''} | 1 | [area-${a.area}.md](constitution/area-${a.area}.md) |`).join('\n');
  const ledgerRows = ledger
    ? areas.map((a, i) => `| ${i + 1} | ${a.prefix || '00001'} | ${a.slug} | ${a.title} | ${a.area} |`).join('\n')
    : '';
  const arch = architecture
    ? '## Project architecture\n\n- Binding observable contracts: CLI surface and exit codes stay observable.\n- Current stack choice: CommonJS modules; this stack is replaceable.\n'
    : '## Project architecture\n\n- placeholder\n';
  const router = [
    '# Product Constitution — 00166 fixture',
    '<!-- sdw-constitution:managed -->',
    `- Updated: 2026-01-01 · Specs folded: ${areas.length} · Areas: ${areas.length}`,
    '', '## Project summary', '', 'Fixture product summary.', '',
    arch, '',
    '## Areas', '', '| Area | Summary | Specs | Details |', '|---|---|---|---|', areaRows, '',
    '## Implemented specs', '', '| Order | Prefix | Slug | Title | Area |', '|---|---|---|---|---|', ledgerRows,
    '<!-- /sdw-constitution:managed -->', ''
  ].join('\n');
  fs.writeFileSync(p.router, router, 'utf8');
  for (const a of areas) {
    fs.mkdirSync(p.areasDir, { recursive: true });
    fs.writeFileSync(path.join(p.areasDir, `area-${a.area}.md`), a.content, 'utf8');
  }
}

function constitutionText(p) {
  let text = fs.readFileSync(p.router, 'utf8');
  if (fs.existsSync(p.areasDir)) {
    for (const name of fs.readdirSync(p.areasDir).sort()) {
      if (/^area-[a-z0-9-]+\.md$/.test(name)) text += `\n${fs.readFileSync(path.join(p.areasDir, name), 'utf8')}`;
    }
  }
  return text;
}

// --- AC18: update --spec without an agent-state block ---------------------

test('AC18: update --spec with no agent-state block records the ledger row, writes no derived prose, and reports current-state-missing', (t) => {
  const p = makeProject(t, 'ac18');
  const spec = writeCanonicalSpec(p.specsDir, {
    suffix: 'alpha-166', title: 'Alpha body independence', area: 'alpha-166',
    token: 'DERIVED_PROSE_TOKEN_00166'
  });
  writeBundle(p, {
    ledger: false,
    areas: [{
      area: 'alpha-166', slug: spec.slug, title: spec.title, prefix: '00001',
      content: areaFile('alpha-166', { prose: 'Alpha keeps records ready for export.', title: spec.title })
    }]
  });

  const result = runProject(p.root, 'update', ['--spec', spec.slug]);
  assert.equal(result.status, 0, `update --spec must exit 0: ${output(result)}`);
  assert.match(output(result), /current-state-missing:\s*alpha-166/, 'the missing agent-state block must be reported for the area');

  const text = constitutionText(p);
  assert.match(text, /\|\s*1\s*\|\s*00001\s*\|\s*00001-alpha-166\s*\|/, 'the ledger row for the folded spec is recorded');
  assert.ok(!text.includes('DERIVED_PROSE_TOKEN_00166'), 'no prose is derived from the specification body');
});

// --- AC19: bootstrap wraps pre-change area bodies verbatim ----------------

test('AC19: bootstrap on a pre-change constitution preserves each existing area body verbatim inside a new agent-state block', (t) => {
  const p = makeProject(t, 'ac19');
  const alpha = writeCanonicalSpec(p.specsDir, {
    prefix: '00001', suffix: 'alpha-166', title: 'Alpha verbatim source', area: 'alpha-166', token: 'ALPHA_00166'
  });
  const beta = writeCanonicalSpec(p.specsDir, {
    prefix: '00002', suffix: 'beta-166', title: 'Beta verbatim source', area: 'beta-166', token: 'BETA_00166'
  });
  const alphaProse = 'ALPHA_VERBATIM_SENTENCE_00166 stays exactly as the pre-change body wrote it.';
  const betaProse = 'BETA_VERBATIM_SENTENCE_00166 stays exactly as the pre-change body wrote it.';
  writeBundle(p, {
    areas: [
      {
        area: 'alpha-166', slug: alpha.slug, title: alpha.title, prefix: '00001',
        content: areaFile('alpha-166', { prose: alphaProse, sections: '## Architecture & stack\n\n- Alpha binding contract stays observable.\n', title: alpha.title })
      },
      {
        area: 'beta-166', slug: beta.slug, title: beta.title, prefix: '00002',
        content: areaFile('beta-166', { prose: betaProse, sections: '## Architecture & stack\n\n- Beta binding contract stays observable.\n', title: beta.title })
      }
    ]
  });

  const result = runProject(p.root, 'bootstrap');
  assert.equal(result.status, 0, `bootstrap must exit 0: ${output(result)}`);

  const blockRe = /<!-- sdw-constitution:agent-state area:([a-z0-9-]+) -->([\s\S]*?)<!-- \/sdw-constitution:agent-state -->/g;
  const blocks = new Map();
  let match;
  const all = constitutionText(p);
  while ((match = blockRe.exec(all)) !== null) {
    if (!blocks.has(match[1])) blocks.set(match[1], match[2]);
  }
  assert.ok(blocks.has('alpha-166'), 'alpha gains an agent-state block');
  assert.ok(blocks.has('beta-166'), 'beta gains an agent-state block');
  assert.ok(blocks.get('alpha-166').includes(alphaProse), 'alpha pre-change body is preserved verbatim inside the block');
  assert.ok(blocks.get('beta-166').includes(betaProse), 'beta pre-change body is preserved verbatim inside the block');
});

test('AC19: bootstrap preserves area text outside a partial pre-existing agent-state block inside the block, idempotently', (t) => {
  const p = makeProject(t, 'ac19-partial-block');
  const spec = writeCanonicalSpec(p.specsDir, {
    prefix: '00001', suffix: 'alpha-partial', title: 'Alpha partial block fixture', area: 'alpha-partial', token: 'ALPHA_PARTIAL_00166'
  });
  const currentStateProse = 'ALPHA_PARTIAL_CURRENT_STATE_00166 stays verbatim from the existing block.';
  const requirements = '## Requirements\n\nALPHA_PARTIAL_REQUIREMENTS_00166 stays verbatim outside the old block.';
  const partialArea = [
    '# Area — alpha-partial',
    '<!-- sdw-constitution:managed area:alpha-partial -->',
    '## Current state',
    '',
    '<!-- sdw-constitution:agent-state area:alpha-partial -->',
    currentStateProse,
    '<!-- /sdw-constitution:agent-state -->',
    '',
    requirements,
    '',
    '## Delivered features',
    '',
    '| Prefix | Feature |',
    '|---|---|',
    `| 00001 | ${spec.title} |`,
    '<!-- /sdw-constitution:managed -->',
    ''
  ].join('\n');
  writeBundle(p, {
    areas: [{
      area: 'alpha-partial', slug: spec.slug, title: spec.title, prefix: '00001',
      content: partialArea
    }]
  });

  const first = runProject(p.root, 'bootstrap');
  assert.equal(first.status, 0, `bootstrap must exit 0: ${output(first)}`);

  const areaPath = path.join(p.areasDir, 'area-alpha-partial.md');
  const firstArea = fs.readFileSync(areaPath, 'utf8');
  const firstRouter = fs.readFileSync(p.router, 'utf8');
  const blockMatch = firstArea.match(/<!-- sdw-constitution:agent-state area:alpha-partial -->([\s\S]*?)<!-- \/sdw-constitution:agent-state -->/);
  assert.ok(blockMatch, 'the area carries an agent-state block after bootstrap');
  const blockInner = blockMatch[1];
  assert.ok(blockInner.includes(currentStateProse), 'existing block content is preserved verbatim inside the block');
  assert.ok(blockInner.includes(requirements), 'text outside the pre-existing block is preserved verbatim inside the block');
  assert.equal(blockInner.split(currentStateProse).length - 1, 1, 'existing block content is not duplicated');
  assert.equal(blockInner.split(requirements).length - 1, 1, 'outside area text is not duplicated');

  const second = runProject(p.root, 'bootstrap');
  assert.equal(second.status, 0, `second bootstrap must exit 0: ${output(second)}`);
  assert.equal(fs.readFileSync(areaPath, 'utf8'), firstArea, 'second bootstrap leaves the area file byte-identical');
  assert.equal(fs.readFileSync(p.router, 'utf8'), firstRouter, 'second bootstrap leaves the router byte-identical');
});

// --- AC20: check drift and warning gates ----------------------------------

test('AC20 drift: check reports a missing agent-state block as drift', (t) => {
  const p = makeProject(t, 'ac20-drift');
  const spec = writeCanonicalSpec(p.specsDir, {
    suffix: 'alpha-166', title: 'Alpha missing block', area: 'alpha-166', token: 'ALPHA_00166'
  });
  writeBundle(p, {
    areas: [{
      area: 'alpha-166', slug: spec.slug, title: spec.title, prefix: '00001',
      content: areaFile('alpha-166', { prose: 'Alpha keeps records ready for export.', sections: '## Architecture & stack\n\n- Alpha binding contract stays observable.\n', title: spec.title })
    }]
  });

  const { proc, parsed } = jsonCheck(p.root);
  assert.equal(proc.status, 1, 'a missing agent-state block is drift, so check fails');
  assert.ok(parsed, `check --json must emit JSON: ${output(proc)}`);
  const relevant = (parsed.drift || []).filter((line) => /alpha-166/i.test(line) && /agent.state|current.state/i.test(line));
  assert.ok(relevant.length > 0, `expected a missing agent-state drift line, got: ${JSON.stringify(parsed.drift)}`);
});

test('AC20 warning: a placeholder reconstructive section warns and --strict fails without affecting default check', (t) => {
  const p = makeProject(t, 'ac20-warning');
  const spec = writeCanonicalSpec(p.specsDir, {
    suffix: 'alpha-166', title: 'Alpha placeholder section', area: 'alpha-166', token: 'ALPHA_00166'
  });
  writeBundle(p, {
    architecture: false,
    areas: [{
      area: 'alpha-166', slug: spec.slug, title: spec.title, prefix: '00001',
      content: areaFile('alpha-166', {
        prose: 'Alpha keeps records ready for export.',
        sections: '## Architecture & stack\n\n- Alpha binding contract stays observable.\n',
        title: spec.title, agentState: true
      })
    }]
  });

  const plain = jsonCheck(p.root);
  assert.equal(plain.proc.status, 0, 'a reconstructive warning does not fail default check');
  assert.ok((plain.parsed.warnings || []).some((line) => /architecture/i.test(line)), 'a missing/placeholder architecture section is warned');

  const strict = jsonCheck(p.root, ['--strict']);
  assert.equal(strict.proc.status, 1, '--strict fails on the same reconstructive warning');
});

// --- AC21: advisory spec-validation warning -------------------------------

test('AC21: check reports spec-validation: <slug> FAIL as an advisory warning for an implemented spec that fails authoring validation', (t) => {
  const p = makeProject(t, 'ac21');
  const spec = writeLegacySpec(p.specsDir, {
    suffix: 'legacy-166', title: 'Legacy validation fixture', area: 'alpha-166'
  });
  const completeSections = [
    '## Architecture & stack', '- Alpha binding contract stays observable.',
    '## Business rules', '- Alpha rules stay enforced.',
    '## Features / behavior', '- Alpha features stay observable.',
    '## Data & state', '- Alpha state stays observable.',
    '## Interfaces', '- Alpha interface stays observable.',
    '## Configuration', '- Alpha configuration stays observable.',
    '## Constraints', '- Node.js standard library only.',
    '## Vocabulary', '- Alpha term names the record.'
  ].join('\n\n');
  writeBundle(p, {
    areas: [{
      area: 'alpha-166', slug: spec.slug, title: spec.title, prefix: '00001',
      content: areaFile('alpha-166', {
        prose: 'Alpha keeps records ready for export.',
        sections: completeSections,
        title: spec.title, agentState: true
      })
    }]
  });

  const { proc, parsed } = jsonCheck(p.root);
  assert.ok(parsed, `check --json must emit JSON: ${output(proc)}`);
  assert.ok(
    (parsed.warnings || []).includes(`spec-validation: ${spec.slug} FAIL`),
    `expected an advisory spec-validation FAIL warning, got: ${JSON.stringify(parsed.warnings)}`
  );
  assert.ok(!(parsed.drift || []).some((line) => line.includes('spec-validation')), 'spec-validation is advisory, not drift');

  const strict = jsonCheck(p.root, ['--strict']);
  assert.equal(strict.proc.status, 0, `advisory spec-validation warnings never fail --strict: ${output(strict.proc)}`);
  assert.ok(
    (strict.parsed.warnings || []).includes(`spec-validation: ${spec.slug} FAIL`),
    'strict check still reports the advisory spec-validation warning'
  );
});

// --- AC24: code evidence from declared surfaces, no spec-body parse -------

test('AC24: a concrete surface named only in a spec body is not treated as a declared code-evidence surface', (t) => {
  const p = makeProject(t, 'ac24-body');
  const spec = writeCanonicalSpec(p.specsDir, {
    suffix: 'alpha-166', title: 'Alpha code evidence', area: 'alpha-166', token: 'ALPHA_00166'
  });
  const bodyFile = path.join(p.specsDir, `${spec.slug}.md`);
  fs.appendFileSync(bodyFile, [
    '', '### Configuration', '', '- `body.only.key.00166` controls the body-only mode.', '',
    '### Target files', '', '- `src/body-only-target-00166.cjs`', ''
  ].join('\n'), 'utf8');
  writeBundle(p, {
    areas: [{
      area: 'alpha-166', slug: spec.slug, title: spec.title, prefix: '00001',
      content: areaFile('alpha-166', {
        prose: 'Alpha keeps records ready for export.',
        sections: '## Architecture & stack\n\n- Alpha binding contract stays observable.\n',
        title: spec.title, agentState: true
      })
    }]
  });

  const { parsed } = jsonCheck(p.root);
  const text = JSON.stringify(parsed || {});
  assert.ok(!text.includes('body.only.key.00166'), 'a spec-body-only config key must not originate a code-evidence check');
  assert.ok(!text.includes('body-only-target-00166.cjs'), 'a spec-body-only target file must not originate a code-evidence check');
});

test('AC24: check verifies a constitution-declared target file against delivered code', (t) => {
  const p = makeProject(t, 'ac24-declared');
  const spec = writeCanonicalSpec(p.specsDir, {
    suffix: 'alpha-166', title: 'Alpha declared surfaces', area: 'alpha-166', token: 'ALPHA_00166'
  });
  const declaredTarget = 'src/declared-target-00166.cjs';
  writeBundle(p, {
    areas: [{
      area: 'alpha-166', slug: spec.slug, title: spec.title, prefix: '00001',
      content: areaFile('alpha-166', {
        prose: 'Alpha keeps records ready for export.',
        sections: [
          '## Architecture & stack', '', '- Alpha binding contract stays observable.', '',
          '## Target files', '', `- \`${declaredTarget}\``
        ].join('\n'),
        title: spec.title, agentState: true
      })
    }]
  });

  const { proc, parsed } = jsonCheck(p.root);
  const text = JSON.stringify(parsed || {});
  assert.ok(
    text.includes(declaredTarget) && /discrepanc|missing|does not exist/i.test(text),
    `a constitution-declared target absent from delivered code must be reported (exit ${proc.status}): ${text}`
  );
});
