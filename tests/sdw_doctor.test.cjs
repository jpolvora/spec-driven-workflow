'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');

const { runDoctor, runSmokeTest, buildIssueReport, detectInstallation, EXPECTED_SKILLS } = require('../skills/sdw-doctor/scripts/sdw_doctor.cjs');
const { canonicalSpec } = require('./fixtures/canonical_spec.cjs');

function makeSkill(skillsRoot, name) {
  const dir = path.join(skillsRoot, name);
  fs.mkdirSync(path.join(dir, 'scripts'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'references'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'references', 'notes.md'), '# Notes\n', 'utf8');
  fs.writeFileSync(path.join(dir, 'scripts', 'tool.cjs'), "'use strict';\nconsole.log('ok');\n", 'utf8');
  const rules = name === 'sdw-rules' ? '' : '\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md).\n';
  fs.writeFileSync(path.join(dir, 'SKILL.md'), `---
name: ${name}
description: Test skill ${name}.
version: 0.1.0
invocation_names:
  - ${name}
---
# ${name}

> When this skill is loaded, output "${name} loaded."
${rules}
See [notes](references/notes.md).
`, 'utf8');
}

function makeInstall(skillsRoot) {
  fs.mkdirSync(skillsRoot, { recursive: true });
  for (const name of EXPECTED_SKILLS) makeSkill(skillsRoot, name);
}

function makeWorkspace(root, options = {}) {
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  const config = options.config || { specsDir: '{projectRoot}/.sdw/specs' };
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify(config, null, 2), 'utf8');
  fs.writeFileSync(path.join(root, '.sdw', 'config.schema.json'), '{}\n', 'utf8');
  fs.writeFileSync(path.join(root, '.sdw', 'directory-structure.md'), '# Structure\n', 'utf8');
  fs.writeFileSync(path.join(specsDir, 'index.specs.md'), `# Specification Index

| Prefix | Slug | Title | Status | Source | Spec Date | Validation | Archival Date |
|---|---|---|---|---|---|---|---|
| 00001 | 00001-demo | Demo | pending | local | 2026-10-21 | PASS | - |
`, 'utf8');
  fs.writeFileSync(path.join(specsDir, '00001-demo.md'), canonicalSpec({
    id: null,
    slug: '00001-demo',
    title: 'Demo',
    source: 'local',
    status: 'draft',
    acs: ['The system shall demonstrate a doctor check.'],
  }), 'utf8');
}

function appendIndexRow(root, prefix, slug, title = 'Demo') {
  fs.appendFileSync(
    path.join(root, '.sdw', 'specs', 'index.specs.md'),
    `| ${prefix} | ${slug} | ${title} | pending | local | 2026-10-21 | PASS | - |\n`,
    'utf8'
  );
}

function addSpec(root, slug, title = 'Demo', content) {
  const body = content !== undefined
    ? content
    : canonicalSpec({ id: null, slug, title, source: 'local', status: 'draft' });
  fs.writeFileSync(path.join(root, '.sdw', 'specs', `${slug}.md`), body, 'utf8');
}

function writeExemptions(root, value) {
  const raw = typeof value === 'string' ? value : JSON.stringify(value, null, 2);
  fs.writeFileSync(path.join(root, '.sdw', 'specs', 'legacy-exemptions.json'), raw, 'utf8');
}

function tempDirs() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-doctor-root-'));
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-doctor-home-'));
  return { root, home };
}

test('sdw-doctor: upstream detection wins over global install', () => {
  const { root, home } = tempDirs();
  try {
    makeInstall(path.join(root, 'skills'));
    fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({ name: 'spec-driven-workflow', version: '0.0.0' }), 'utf8');
    makeInstall(path.join(home, '.agents', 'skills'));
    const detected = detectInstallation(root, home);
    assert.equal(detected.mode, 'upstream');
    assert.ok(detected.skillsRoot.endsWith(path.join('root', 'skills').split(path.sep).pop()));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('sdw-doctor: vendored skills without the upstream marker are not treated as upstream', () => {
  const { root, home } = tempDirs();
  try {
    makeInstall(path.join(root, 'skills'));
    fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({ name: 'consumer-app' }), 'utf8');
    const detected = detectInstallation(root, home);
    assert.notEqual(detected.mode, 'upstream');
    assert.equal(detected.mode, 'missing');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('sdw-doctor: consumer-local install passes with valid workspace', () => {
  const { root, home } = tempDirs();
  try {
    makeInstall(path.join(root, '.agents', 'skills'));
    makeWorkspace(root);
    const result = runDoctor({ root, homeDir: home });
    assert.equal(result.mode, 'consumer-local');
    assert.equal(result.ok, true, JSON.stringify(result.findings));
    assert.equal(result.presentSkills.length, EXPECTED_SKILLS.length);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('sdw-doctor: hybrid mode checks the global install quickly', () => {
  const { root, home } = tempDirs();
  try {
    makeInstall(path.join(home, '.agents', 'skills'));
    makeWorkspace(root);
    const result = runDoctor({ root, homeDir: home });
    assert.equal(result.mode, 'hybrid');
    assert.equal(result.globalRoot, path.join(home, '.agents', 'skills').replace(/\\/g, '/'));
    assert.equal(result.ok, true, JSON.stringify(result.findings));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('sdw-doctor: missing install reports npx remediation and stops', () => {
  const { root, home } = tempDirs();
  try {
    const result = runDoctor({ root, homeDir: home });
    assert.equal(result.mode, 'missing');
    assert.equal(result.ok, false);
    assert.ok(result.findings.some(f => f.code === 'installation-missing'));
    assert.ok(result.remediation.some(line => line.includes('npx skills add')));
    assert.ok(result.remediation.some(line => line.startsWith('Stop:')));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('sdw-doctor: missing skill is an error with reinstall advice', () => {
  const { root, home } = tempDirs();
  try {
    makeInstall(path.join(root, '.agents', 'skills'));
    fs.rmSync(path.join(root, '.agents', 'skills', 'sdw-run', 'SKILL.md'));
    makeWorkspace(root);
    const result = runDoctor({ root, homeDir: home });
    assert.equal(result.ok, false);
    assert.ok(result.findings.some(f => f.code === 'skill-missing' && f.subject === 'sdw-run'));
    assert.ok(result.remediation.some(line => line.includes('npx skills add')));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('sdw-doctor: invalid config suggests sdw-config remediation', () => {
  const { root, home } = tempDirs();
  try {
    makeInstall(path.join(root, '.agents', 'skills'));
    makeWorkspace(root, { config: { scoreMin: 8 } });
    const result = runDoctor({ root, homeDir: home });
    assert.equal(result.ok, false);
    assert.ok(result.findings.some(f => f.code === 'workspace-config-schema'));
    assert.ok(result.remediation.some(line => line.includes('sdw-config/scripts/sdw_config.cjs init')));
    assert.ok(result.remediation.some(line => line.includes('sdw_config.cjs check')));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('sdw-doctor: upstream audit passes with aggregate legacy exemptions on this repository', () => {
  const repoRoot = path.join(__dirname, '..');
  const result = runDoctor({ root: repoRoot, homeDir: path.join(os.tmpdir(), 'sdw-doctor-unused-home') });
  assert.equal(result.mode, 'upstream');
  assert.equal(result.presentSkills.length, EXPECTED_SKILLS.length, 'all installed skills are detected');
  assert.equal(result.ok, true, JSON.stringify(result.findings));
  assert.equal(result.errors, 0);
  assert.ok(
    !result.findings.some((f) => f.code === 'spec-invalid' || f.code === 'spec-unregistered'),
    'allowlisted legacy specs and registered revision files produce no findings'
  );
  const exempt = result.findings.filter((f) => f.code === 'spec-legacy-exempt');
  assert.equal(exempt.length, 1, 'exactly one aggregate legacy exemption warning');
  assert.match(exempt[0].message, /163 legacy specification\(s\) exempted/);
  assert.match(exempt[0].message, /\.sdw\/specs\/legacy-exemptions\.json/);
  assert.match(exempt[0].message, /2026-12-23/);
});

test('sdw-doctor: legacy exemptions file contains exact dated slugs without canonical specs', () => {
  const repoRoot = path.join(__dirname, '..');
  const exemptionsPath = path.join(repoRoot, '.sdw', 'specs', 'legacy-exemptions.json');
  const entries = JSON.parse(fs.readFileSync(exemptionsPath, 'utf8'));
  assert.ok(Array.isArray(entries));
  assert.equal(entries.length, 163);
  const slugs = entries.map((e) => e.slug);
  assert.equal(new Set(slugs).size, slugs.length, 'no duplicate slugs');
  for (const entry of entries) {
    assert.match(entry.slug, /^\d{5}-[A-Za-z0-9-]+$/, `exact slug: ${entry.slug}`);
    assert.ok(!entry.slug.endsWith('.md'));
    assert.ok(!/[/\\*?[\]{}()|]/.test(entry.slug), `no glob/slash chars: ${entry.slug}`);
    assert.ok(typeof entry.reason === 'string' && entry.reason.trim().length > 0);
    assert.equal(entry.approvedAt, '2026-12-23');
    assert.ok(fs.existsSync(path.join(repoRoot, '.sdw', 'specs', `${entry.slug}.md`)), `spec file exists: ${entry.slug}`);
  }
  assert.ok(!slugs.some((s) => /^(00219|00220|00221|00222)-/.test(s)), 'canonical specs 00219-00222 are not exempted');
});

test('00106 AC1/CR-002 regression: doctor smoke emits a config whose scoreMin is 9', () => {
  const repoRoot = path.join(__dirname, '..');
  const result = runSmokeTest({ root: repoRoot, keep: true, timeoutMs: 180000 });
  const projectDir = result.projectRoot;
  try {
    assert.ok(projectDir && projectDir !== repoRoot, 'runSmokeTest with keep returns the emitted smoke project directory');
    const config = JSON.parse(fs.readFileSync(path.join(projectDir, '.sdw', 'config.json'), 'utf8'));
    assert.equal(config.scoreMin, 9, 'doctor smoke emitted config seeds scoreMin 9');
    assert.notEqual(config.scoreMin, 8, 'doctor smoke emitted config no longer seeds the old scoreMin 8');
  } finally {
    if (projectDir && projectDir !== repoRoot) fs.rmSync(projectDir, { recursive: true, force: true });
  }
});

test('sdw-doctor: issue report captures errors and suggestions', () => {
  const report = buildIssueReport({
    mode: 'smoke',
    projectRoot: '/tmp/project',
    skillsRoot: '/tmp/skills',
    exitCode: 1,
    runId: 'run-1',
    stateStatus: 'failed',
    errors: [{ step: 4, error: 'Verification Gate failed' }],
    suggestions: ['Fix the test command'],
    stdout: '',
    stderr: 'boom'
  });
  assert.match(report, /Verification Gate failed/);
  assert.match(report, /Fix the test command/);
});

test('PR115 thread PRRT_kwDOVPKGU87DAPyl: doctor passes the project root so an outside-root constitution.file is a workspace-config-schema error', () => {
  const { root, home } = tempDirs();
  try {
    makeInstall(path.join(root, '.agents', 'skills'));
    makeWorkspace(root, {
      config: {
        specsDir: '{projectRoot}/.sdw/specs',
        constitution: { enabled: true, file: '/tmp/outside-constitution.md' }
      }
    });
    const result = runDoctor({ root, homeDir: home });
    assert.equal(result.ok, false, JSON.stringify(result.findings));
    assert.ok(
      result.findings.some(f => f.code === 'workspace-config-schema' && /constitution\.file/.test(f.message)),
      `doctor names constitution.file: ${JSON.stringify(result.findings)}`
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('PR115 thread PRRT_kwDOVPKGU87DAPyl: doctor passes a valid token-relative constitution path inside the root', () => {
  const { root, home } = tempDirs();
  try {
    makeInstall(path.join(root, '.agents', 'skills'));
    makeWorkspace(root, {
      config: {
        specsDir: '{projectRoot}/.sdw/specs',
        constitution: { enabled: true, file: '{specsDir}/../constitution.md' }
      }
    });
    const result = runDoctor({ root, homeDir: home });
    assert.equal(
      result.findings.some(f => f.code === 'workspace-config-schema'),
      false,
      `doctor reports no workspace-config-schema error for {specsDir}/../constitution.md: ${JSON.stringify(result.findings)}`
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('sdw-doctor: versioned revision files of a registered group are not spec-unregistered', () => {
  const { root, home } = tempDirs();
  try {
    makeInstall(path.join(root, '.agents', 'skills'));
    makeWorkspace(root);
    addSpec(root, '00140-us-demo', 'Demo');
    addSpec(root, '00140-v01-us-demo', 'Demo');
    appendIndexRow(root, '00140', '00140-v01-us-demo');
    const result = runDoctor({ root, homeDir: home });
    assert.ok(
      !result.findings.some((f) => f.code === 'spec-unregistered' && f.subject.startsWith('00140')),
      JSON.stringify(result.findings)
    );
    assert.equal(result.ok, true, JSON.stringify(result.findings));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('sdw-doctor: spec file in an unregistered group still emits spec-unregistered', () => {
  const { root, home } = tempDirs();
  try {
    makeInstall(path.join(root, '.agents', 'skills'));
    makeWorkspace(root);
    addSpec(root, '00999-unregistered-demo', 'Demo');
    const result = runDoctor({ root, homeDir: home });
    assert.ok(result.findings.some((f) => f.code === 'spec-unregistered' && f.subject === '00999-unregistered-demo'));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('sdw-doctor: allowlisted legacy spec is exempt with one aggregate warning', () => {
  const { root, home } = tempDirs();
  try {
    makeInstall(path.join(root, '.agents', 'skills'));
    makeWorkspace(root);
    addSpec(root, '00002-legacy', 'Legacy', '# Legacy\n\nPre-canonical body without frontmatter.\n');
    appendIndexRow(root, '00002', '00002-legacy', 'Legacy');
    writeExemptions(root, [
      { slug: '00002-legacy', reason: 'pre-canonical legacy specification preserved as delivered/archived history', approvedAt: '2026-12-23' },
    ]);
    const result = runDoctor({ root, homeDir: home });
    assert.equal(result.ok, true, JSON.stringify(result.findings));
    assert.ok(!result.findings.some((f) => f.code === 'spec-invalid'));
    const exempt = result.findings.filter((f) => f.code === 'spec-legacy-exempt');
    assert.equal(exempt.length, 1);
    assert.match(exempt[0].message, /1 legacy specification\(s\) exempted/);
    assert.match(exempt[0].message, /\.sdw\/specs\/legacy-exemptions\.json/);
    assert.match(exempt[0].message, /2026-12-23/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('sdw-doctor: non-allowlisted invalid spec still fails with spec-invalid', () => {
  const { root, home } = tempDirs();
  try {
    makeInstall(path.join(root, '.agents', 'skills'));
    makeWorkspace(root);
    addSpec(root, '00002-legacy', 'Legacy', '# Legacy\n\nPre-canonical body without frontmatter.\n');
    appendIndexRow(root, '00002', '00002-legacy', 'Legacy');
    const result = runDoctor({ root, homeDir: home });
    assert.equal(result.ok, false);
    assert.ok(result.findings.some((f) => f.code === 'spec-invalid' && f.subject === '00002-legacy.md'));
    assert.ok(!result.findings.some((f) => f.code === 'spec-legacy-exempt'));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('sdw-doctor: malformed allowlist fails closed with spec-legacy-exemption-invalid', () => {
  const { root, home } = tempDirs();
  try {
    makeInstall(path.join(root, '.agents', 'skills'));
    makeWorkspace(root);
    writeExemptions(root, '{not json');
    const result = runDoctor({ root, homeDir: home });
    assert.equal(result.ok, false);
    assert.ok(result.findings.some((f) => f.code === 'spec-legacy-exemption-invalid'));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('sdw-doctor: JSON null allowlist fails closed with spec-legacy-exemption-invalid', () => {
  const { root, home } = tempDirs();
  try {
    makeInstall(path.join(root, '.agents', 'skills'));
    makeWorkspace(root);
    writeExemptions(root, 'null');
    const result = runDoctor({ root, homeDir: home });
    assert.equal(result.ok, false);
    assert.ok(result.findings.some((f) => f.code === 'spec-legacy-exemption-invalid' && /JSON array/.test(f.message)));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('sdw-doctor: allowlist entry naming an unknown spec fails with spec-legacy-exemption-invalid', () => {
  const { root, home } = tempDirs();
  try {
    makeInstall(path.join(root, '.agents', 'skills'));
    makeWorkspace(root);
    writeExemptions(root, [
      { slug: '00999-missing', reason: 'pre-canonical legacy specification preserved as delivered/archived history', approvedAt: '2026-12-23' },
    ]);
    const result = runDoctor({ root, homeDir: home });
    assert.equal(result.ok, false);
    assert.ok(result.findings.some((f) => f.code === 'spec-legacy-exemption-invalid' && /00999-missing/.test(f.message)));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('sdw-doctor: duplicate or glob allowlist slugs fail with spec-legacy-exemption-invalid', () => {
  const { root, home } = tempDirs();
  try {
    makeInstall(path.join(root, '.agents', 'skills'));
    makeWorkspace(root);
    const entry = { slug: '00001-demo', reason: 'pre-canonical legacy specification preserved as delivered/archived history', approvedAt: '2026-12-23' };
    writeExemptions(root, [entry, entry]);
    const dupResult = runDoctor({ root, homeDir: home });
    assert.equal(dupResult.ok, false);
    assert.ok(dupResult.findings.some((f) => f.code === 'spec-legacy-exemption-invalid' && /Duplicate/.test(f.message)));
    writeExemptions(root, [{ ...entry, slug: '00001-*' }]);
    const globResult = runDoctor({ root, homeDir: home });
    assert.equal(globResult.ok, false);
    assert.ok(globResult.findings.some((f) => f.code === 'spec-legacy-exemption-invalid' && /glob/.test(f.message)));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('sdw-doctor test: sandbox smoke pipeline completes every step', () => {
  const repoRoot = path.join(__dirname, '..');
  const result = runSmokeTest({ root: repoRoot, timeoutMs: 180000 });
  assert.equal(result.ok, true, JSON.stringify({ errors: result.errors, stderr: result.stderr.slice(-2000) }, null, 2));
  assert.equal(result.stateStatus, 'completed');
  assert.equal(result.steps['8'], 'completed');
  assert.equal(result.exitCode, 0);
});
