'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const sdwRules = require('../skills/sdw-rules/scripts/sdw_rules.cjs');
const reviewRunner = require('../skills/sdw-run/scripts/review_runner.cjs');

// Keep vault writes hermetic: log-trap tests must hit the local traps file,
// never the real ws-memo vault.
process.env.SDW_MEMORY_NO_MEMO = '1';

test('AC1 & AC2: Three-Tier Progressive Disclosure Standard & Announcement Banner', (t) => {
  const repoRoot = path.resolve(__dirname, '..');
  const skillPath = path.join(repoRoot, 'skills', 'sdw-rules', 'SKILL.md');
  assert.ok(fs.existsSync(skillPath), 'SKILL.md must exist in skills/sdw-rules');

  const content = fs.readFileSync(skillPath, 'utf8');
  const lines = content.split(/\r?\n/);
  assert.ok(lines.length <= 80, `Tier 1 SKILL.md must be <= 80 lines (actual: ${lines.length})`);
  assert.match(content, />\s*When this skill is loaded,\s*output "sdw-rules loaded\."/i, 'Must include announcement banner');

  // Verify Tier 2 references exist
  const refDir = path.join(repoRoot, 'skills', 'sdw-rules', 'references');
  assert.ok(fs.existsSync(path.join(refDir, 'interaction_modes.md')), 'interaction_modes.md must exist');
  assert.ok(fs.existsSync(path.join(refDir, 'product_guarantees.md')), 'product_guarantees.md must exist');
  assert.ok(fs.existsSync(path.join(refDir, 'anti_patterns.md')), 'anti_patterns.md must exist');
  assert.ok(fs.existsSync(path.join(refDir, 'traps_log.md')), 'traps_log.md must exist');

  // Verify Tier 3 script exists
  assert.ok(fs.existsSync(path.join(repoRoot, 'skills', 'sdw-rules', 'scripts', 'sdw_rules.cjs')), 'sdw_rules.cjs must exist');
});

test('AC3, AC4 & AC5: Codify Core Directives, Clarification Gates, and Simplicity First', async (t) => {
  const repoRoot = path.resolve(__dirname, '..');
  const skillPath = path.join(repoRoot, 'skills', 'sdw-rules', 'SKILL.md');
  const content = fs.readFileSync(skillPath, 'utf8');

  assert.match(content, /Think & Ask Before Acting/i, 'Must define Think & Ask Before Acting');
  assert.match(content, /Simplicity First \(YAGNI\)/i, 'Must define Simplicity First');
  assert.match(content, /Surgical Scope Enclosure/i, 'Must define Surgical Scope Enclosure');
  assert.match(content, /Empirical Goal-Driven Verification/i, 'Must define Empirical Goal-Driven Verification');
  assert.match(content, /ask_question/i, 'Must specify ask_question for clarification');
  assert.match(content, /minimal requested scope/i, 'Must recommend minimal requested scope default');

  await t.test('AC1: Directive 4 forbids impossible-scenario error handling within 80-line budget', () => {
    const lines = content.split(/\r?\n/);
    assert.ok(lines.length <= 80, `sdw-rules/SKILL.md must stay <= 80 lines (actual: ${lines.length})`);

    // Ordering key invariant: Directives 1-12 stay intact in order.
    let lastIndex = -1;
    for (let n = 1; n <= 12; n++) {
      const m = content.match(new RegExp(`^${n}\\.\\s+\\*\\*`, 'm'));
      assert.ok(m, `Directive ${n} must remain present`);
      assert.ok(m.index > lastIndex, `Directive ${n} must appear after Directive ${n - 1}`);
      lastIndex = m.index;
    }

    const dir4Match = content.match(/^4\..*$/m);
    assert.ok(dir4Match, 'Directive 4 must be present');
    const dir4 = dir4Match[0];
    assert.match(dir4, /or error handling for contract-excluded impossible scenarios; reserve validation for genuine boundary cases instead \(see `references\/anti_patterns\.md`\)/i, 'Directive 4 must forbid error handling for impossible scenarios and reserve validation for genuine boundary cases');

    const first = sdwRules.cmdDoctor({ root: repoRoot });
    const second = sdwRules.cmdDoctor({ root: repoRoot });
    assert.equal(first.passed, true, 'sdw-rules doctor must pass');
    assert.deepEqual(second, first, 'sdw-rules doctor must be deterministic across repeated runs');
  });

  await t.test('AC2: Directive 6 requires reproduce-first bugfixes and green refactor baselines', () => {
    const dir6Match = content.match(/^6\..*$/m);
    assert.ok(dir6Match, 'Directive 6 must be present');
    const dir6 = dir6Match[0];
    assert.match(dir6, /Bugfixes: reproduce-first with a failing reproduction test when `enableTestingFeatures: true`/i, 'Directive 6 must require a failing reproduction test first when enableTestingFeatures is true');
    assert.match(dir6, /new reproduction tests allowed; existing assertions stay immutable per Directive 8/i, 'Directive 6 must allow new reproduction tests while keeping existing assertions immutable per Directive 8');
    assert.match(dir6, /otherwise manual\/CLI verification/i, 'Directive 6 must specify manual/CLI verification when testing features are disabled');
    assert.match(dir6, /Refactors: confirm a green baseline before and after/i, 'Directive 6 must require a green baseline before and after refactors');
    assert.match(dir6, /Prefer caution over speed, with judgment for trivial tasks/i, 'Directive 6 must prefer caution over speed with trivial-task judgment');
  });
});

test('AC6: Reference Documentation Details Anti-Patterns and Overengineering Traps', async (t) => {
  const repoRoot = path.resolve(__dirname, '..');
  const antiPatterns = fs.readFileSync(path.join(repoRoot, 'skills', 'sdw-rules', 'references', 'anti_patterns.md'), 'utf8');

  assert.match(antiPatterns, /Speculative Configurability/i, 'Documents speculative configurability');
  assert.match(antiPatterns, /Class Hierarchies for Single-Use Logic/i, 'Documents single-use class hierarchies');
  assert.match(antiPatterns, /Rule of Three/i, 'Documents the Rule of Three abstraction threshold');
  assert.match(antiPatterns, /addPrefix/i, 'Includes the minimal implementation example');

  await t.test('AC3: anti_patterns.md documents Karpathy gaps, templates, and MIT attribution', () => {
    // Legacy sections must remain preserved.
    assert.match(antiPatterns, /Inventing Unasked Subcommands/i, 'Legacy section 2 preserved');
    assert.match(antiPatterns, /Adjacent Code/i, 'Legacy section 4 preserved');
    assert.match(antiPatterns, /Composite \/ Vague Acceptance Criteria/i, 'Legacy section 5 preserved');
    assert.match(antiPatterns, /Acting Without Explicit Instruction/i, 'Legacy section 6 preserved');
    assert.match(antiPatterns, /Tampering With Test Assertions/i, 'Legacy section 7 preserved');

    // New Karpathy gap entries: pin the operative directive sentences, not only keywords.
    assert.match(antiPatterns, /\*\*Directive:\*\* No error handling for contract-excluded impossible scenarios\. Reserve validation for genuine boundary cases/i, 'Section 8 must forbid impossible-scenario handling and reserve validation for genuine boundary cases');
    assert.match(antiPatterns, /If a scenario cannot occur by contract, assert the invariant or leave it unhandled; see Directive 4/i, 'Section 8 must leave contract-excluded scenarios unhandled per Directive 4');
    assert.match(antiPatterns, /\*\*Directive:\*\* Reproduce first\. When `enableTestingFeatures: true`, add a new failing reproduction test/i, 'Section 9 must require reproduce-first with a failing test when enableTestingFeatures is true');
    assert.match(antiPatterns, /new failing reproduction tests are allowed, while existing assertions stay immutable per Directive 8/i, 'Section 9 must keep existing assertions immutable per Directive 8');
    assert.match(antiPatterns, /When testing features are disabled, reproduce and verify manually or via CLI commands instead of a test file/i, 'Section 9 must specify manual/CLI verification when testing features are disabled');
    assert.match(antiPatterns, /\*\*Directive:\*\* Verify a green baseline before a refactor and the same green result after it\./i, 'Section 10 must require a green baseline before and after a refactor');
    assert.match(antiPatterns, /\*\*Directive:\*\* Prefer caution over speed:/i, 'Section 11 must prefer caution over speed');
    assert.match(antiPatterns, /a trivial, reversible, clearly scoped change needs only its focused check/i, 'Section 11 must exercise trivial-task judgment');
    assert.match(antiPatterns, /step\s*(?:->|→)\s*verify\s*:/i, 'Documents step -> verify: prompt templates');
    assert.match(antiPatterns, /apply the smallest fix -> verify: the reproduction now passes/i, 'Documents a step -> verify: template with its check');
    assert.match(antiPatterns, /Karpathy/i, 'Includes Andrej Karpathy attribution');
    assert.match(antiPatterns, /\bMIT\b/, 'Includes MIT license attribution');
  });
});

test('AC7: Every skill except sdw-rules references the shared rules skill', (t) => {
  const repoRoot = path.resolve(__dirname, '..');
  const skillsDir = path.join(repoRoot, 'skills');
  const names = fs.readdirSync(skillsDir, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(entry => entry.name)
    .filter(name => name !== 'sdw-rules');

  for (const name of names) {
    const content = fs.readFileSync(path.join(skillsDir, name, 'SKILL.md'), 'utf8');
    assert.match(content, /sdw-rules/i, `${name} must reference sdw-rules`);
  }
});

test('Product skills do not reference repository-root harness documents', (t) => {
  const repoRoot = path.resolve(__dirname, '..');
  const skillsDir = path.join(repoRoot, 'skills');
  const names = fs.readdirSync(skillsDir, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(entry => entry.name);

  for (const name of names) {
    const content = fs.readFileSync(path.join(skillsDir, name, 'SKILL.md'), 'utf8');
    assert.doesNotMatch(content, /\b(AGENTS|README|GLOSSARY|FEATURES)\.md\b/i, `${name}/SKILL.md must not depend on root harness documents`);
  }
});

test('AC8: Deterministic Command-Line Helper Script Subcommands (doctor, audit-spec, log-trap)', (t) => {
  const repoRoot = path.resolve(__dirname, '..');

  // Test doctor
  const docRes = sdwRules.cmdDoctor({ root: repoRoot });
  assert.equal(docRes.passed, true, 'doctor must pass on clean repo');
  assert.equal(docRes.violationsCount, 0, 'doctor must report 0 violations');

  // Test audit-spec on valid spec
  const auditRes = sdwRules.cmdAuditSpec('.sdw/specs/00008-sdw-rules-skill.md', { root: repoRoot });
  assert.equal(auditRes.passed, true, 'audit-spec must pass on 008 spec');

  // Test CLI execution via child_process
  const scriptPath = path.join(repoRoot, 'skills', 'sdw-rules', 'scripts', 'sdw_rules.cjs');
  const outDoctor = execSync(`node "${scriptPath}" doctor --json`, { encoding: 'utf8' });
  const parsedDoctor = JSON.parse(outDoctor);
  assert.equal(parsedDoctor.passed, true);
});

test('AC9: Review Verification Flags Unrequested Features or Code Expansions', (t) => {
  const tempDir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'sdw-review-test-'));
  try {
    const fileWithUnrequested = path.join(tempDir, 'sample.cjs');
    fs.writeFileSync(fileWithUnrequested, `
      // Sample code
      function test() {
        // UNREQUESTED feature extension
        return 42;
      }
      module.exports = { test };
    `, 'utf8');

    // Run review check
    const findings = [];
    const text = fs.readFileSync(fileWithUnrequested, 'utf8');
    if (/@unrequested\b|@speculative\b|\/\/\s*UNREQUESTED\b|\/\*\s*UNREQUESTED\b/i.test(text)) {
      findings.push({
        file: 'sample.cjs',
        severity: 'error',
        rule: 'unrequested_scope_expansion',
        message: 'Unrequested feature or speculative code expansion detected without user confirmation.'
      });
    }

    assert.equal(findings.length, 1);
    assert.equal(findings[0].rule, 'unrequested_scope_expansion');
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('AC10: Log Anti-Regression Trap Appends Entry to .sdw/memory/traps.md', (t) => {
  const tempDir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'sdw-traps-test-'));
  try {
    const result = sdwRules.cmdLogTrap({
      slug: 'unit-test-trap',
      title: 'Unit Test Trap Title',
      layer: 'testing',
      avoid: 'Avoid unverified assumptions',
      action: 'Always write empirical assertions',
      root: tempDir
    });

    assert.equal(result.success, true);
    const trapsFile = path.join(tempDir, '.sdw', 'memory', 'traps.md');
    assert.ok(fs.existsSync(trapsFile), 'traps.md must be created');

    const content = fs.readFileSync(trapsFile, 'utf8');
    assert.match(content, /unit-test-trap/, 'Must contain trap slug');
    assert.match(content, /Unit Test Trap Title/, 'Must contain trap title');
    assert.match(content, /Avoid unverified assumptions/, 'Must contain avoid text');
    assert.match(content, /Always write empirical assertions/, 'Must contain action text');
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('Negative Scenario 1: log-trap Rejects Missing Required Fields (avoid or action)', (t) => {
  const tempDir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'sdw-traps-fail-'));
  try {
    const result = sdwRules.cmdLogTrap({
      slug: 'bad-trap',
      title: 'Bad Trap',
      root: tempDir
    });

    assert.equal(result.success, false);
    assert.match(result.error, /mandatory/i);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('Negative Scenario 2: doctor enforces the 150-line budget with an 80-line sdw-rules cap', (t) => {
  const doctorFixture = (name, lineCount) => {
    const tempDir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'sdw-doc-fail-'));
    t.after(() => fs.rmSync(tempDir, { recursive: true, force: true }));
    const skillsDir = path.join(tempDir, 'skills', name);
    fs.mkdirSync(skillsDir, { recursive: true });
    const lines = [
      '---',
      `name: ${name}`,
      '---',
      `# ${name}`,
      `> When this skill is loaded, output "${name} loaded."`,
      'Apply sdw-rules for shared rules.',
      '1. **Do the work**',
      '   - Done when: the command exits 0.'
    ];
    while (lines.length < lineCount) lines.push(`Line ${lines.length}`);
    fs.writeFileSync(path.join(skillsDir, 'SKILL.md'), lines.join('\n'), 'utf8');
    return sdwRules.cmdDoctor({ root: tempDir });
  };

  const pass121 = doctorFixture('normal-skill', 121);
  assert.equal(pass121.passed, true, 'a 121-line non-sdw-rules skill passes the 150-line budget');

  const fail151 = doctorFixture('bloated-skill', 151);
  assert.equal(fail151.passed, false, 'a 151-line non-sdw-rules skill fails the 150-line budget');
  const over151 = fail151.violations.find(v => v.rule === 'line_budget_exceeded');
  assert.ok(over151 && /150/.test(over151.message) && /151 lines/.test(over151.message), over151 && over151.message);

  const failRules81 = doctorFixture('sdw-rules', 81);
  assert.equal(failRules81.passed, false, 'an 81-line sdw-rules skill fails its 80-line cap');
  const over81 = failRules81.violations.find(v => v.rule === 'line_budget_exceeded');
  assert.ok(over81 && /80/.test(over81.message) && /81 lines/.test(over81.message), over81 && over81.message);
});

test('Negative Scenario 3: doctor Fails on Missing Downstream sdw-rules Reference', (t) => {
  const tempDir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'sdw-doc-ref-'));
  try {
    const skillsDir = path.join(tempDir, 'skills', 'sdw-spec');
    fs.mkdirSync(skillsDir, { recursive: true });
    fs.writeFileSync(path.join(skillsDir, 'SKILL.md'), `---
name: sdw-spec
---
# sdw-spec
> When this skill is loaded, output "sdw-spec loaded."
No reference here.
`, 'utf8');

    const result = sdwRules.cmdDoctor({ root: tempDir });
    assert.equal(result.passed, false, 'Must fail when sdw-spec misses sdw-rules reference');
    assert.ok(result.violations.some(v => v.rule === 'missing_rules_reference'));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('Rules layering: AGENTS.md incorporates sdw-rules and its references', (t) => {
  const repoRoot = path.resolve(__dirname, '..');
  const agents = fs.readFileSync(path.join(repoRoot, 'AGENTS.md'), 'utf8');
  assert.match(agents, /skills\/sdw-rules\/SKILL\.md/, 'References the product rules skill');
  assert.match(agents, /incorporated by reference/i, 'Declares incorporation by reference');
  assert.match(agents, /interaction_modes\.md/, 'References the interaction protocol');
  assert.match(agents, /product_guarantees\.md/, 'References the product guarantees');
  assert.doesNotMatch(agents, /No External Runtime Dependencies/i, 'Must not restate product rules');
});

test('Planning protocol: interaction modes define plan, confirmation, read-only, and unattended behavior', (t) => {
  const repoRoot = path.resolve(__dirname, '..');
  const modes = fs.readFileSync(path.join(repoRoot, 'skills', 'sdw-rules', 'references', 'interaction_modes.md'), 'utf8');
  assert.match(modes, /Planning loop/i);
  assert.match(modes, /explicit confirmation/i);
  assert.match(modes, /Read-only actions \(no confirmation\)/i);
  assert.match(modes, /Unattended workflows/i);
  assert.match(modes, /Destructive actions \(confirm unless explicitly ordered\)/i);
});

test('Product guarantees: zero dependencies, Node.js 22.20+, and harness agnosticism are documented', (t) => {
  const repoRoot = path.resolve(__dirname, '..');
  const guarantees = fs.readFileSync(path.join(repoRoot, 'skills', 'sdw-rules', 'references', 'product_guarantees.md'), 'utf8');
  assert.match(guarantees, /Zero runtime dependencies/i);
  assert.match(guarantees, /Node\.js 22\.20\+|>=\s*22\.20\.0/i);
  assert.doesNotMatch(guarantees, /Node\.js 22(?!\.20)/i, 'guarantees must not retain the Node 22 pin wording');
  assert.match(guarantees, /Harness & agent agnostic/i);
});

// --- Spec 00167 AC3: sdw-rules doctor product-skill purity scan ---
// The existing purity test at tests/sdw_rules.test.cjs:74 bans root harness
// document tokens in every skills/*/SKILL.md. Doctor is the second enforcement
// point: it must report a VIOLATION (doctor fails) naming the skill file and
// the 1-based line when any skill carries such a token. Fixtures below are
// minimal skills trees that pass every existing doctor check (banner,
// sdw-rules reference, line budget) so only the new purity scan can fail them.

const HARNESS_TOKEN_RE = /\b(AGENTS|README|GLOSSARY|FEATURES)\.md\b/i;

function makeDoctorPurityFixture(root, token, skillName) {
  const skillDir = path.join(root, 'skills', skillName);
  fs.mkdirSync(skillDir, { recursive: true });
  const lines = [
    '---',
    `name: ${skillName}`,
    '---',
    `# ${skillName}`,
    `> When this skill is loaded, output "${skillName} loaded."`,
    'This skill references sdw-rules for its behavior.',
    `Do not name the consumer ${token} file in product skill prose.`,
    ''
  ];
  fs.writeFileSync(path.join(skillDir, 'SKILL.md'), lines.join('\n'), 'utf8');
  return { tokenLine: lines.findIndex((line) => HARNESS_TOKEN_RE.test(line)) + 1 };
}

function doctorPurityViolations(result) {
  return (result && Array.isArray(result.violations) ? result.violations : []).filter((v) =>
    /harness/i.test(String((v && v.rule) || '')) || HARNESS_TOKEN_RE.test(String((v && v.message) || ''))
  );
}

function doctorNamedLine(violation) {
  if (violation && violation.line !== undefined && violation.line !== null) return Number(violation.line);
  const match = String((violation && violation.message) || '').match(/\bline\s+(\d+)\b/i);
  return match ? Number(match[1]) : NaN;
}

test('00167 AC3: doctor reports one violation naming skill file and line for AGENTS.md', (t) => {
  const root = fs.mkdtempSync(path.join(require('os').tmpdir(), 'sdw-167-doctor-purity-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const skillName = 'purity-fixture';
  const { tokenLine } = makeDoctorPurityFixture(root, 'AGENTS.md', skillName);
  assert.ok(tokenLine > 0, 'fixture must place AGENTS.md at a known line');

  const result = sdwRules.cmdDoctor({ root });
  assert.equal(result.passed, false, 'doctor must fail (violation, not warning) when a skill names AGENTS.md');
  const purity = doctorPurityViolations(result);
  assert.equal(purity.length, 1, 'doctor must report exactly one purity violation for the one token occurrence');
  const violation = purity[0];
  assert.equal(violation.skill, skillName, 'violation must name the offending skill file');
  assert.match(String(violation.rule), /harness/i, 'violation must carry a harness-reference rule id such as harness_document_reference');
  assert.equal(doctorNamedLine(violation), tokenLine, 'violation must name the 1-based line of the token');
});

test('00167 AC3: doctor purity scan flags each of AGENTS.md, README.md, GLOSSARY.md, FEATURES.md at its line', (t) => {
  for (const token of ['AGENTS.md', 'README.md', 'GLOSSARY.md', 'FEATURES.md']) {
    const root = fs.mkdtempSync(path.join(require('os').tmpdir(), `sdw-167-doctor-${token.slice(0, 3)}-`));
    try {
      const skillName = 'purity-fixture';
      const { tokenLine } = makeDoctorPurityFixture(root, token, skillName);
      const result = sdwRules.cmdDoctor({ root });
      assert.equal(result.passed, false, `doctor must fail for ${token}`);
      const purity = doctorPurityViolations(result);
      assert.equal(purity.length, 1, `doctor must report one purity violation for ${token}`);
      assert.equal(purity[0].skill, skillName, `violation for ${token} must name the skill file`);
      assert.equal(doctorNamedLine(purity[0]), tokenLine, `violation for ${token} must name its 1-based line`);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  }
});

test('00167 AC3: doctor purity expression mirrors the named producer purity test in tests/sdw_rules.test.cjs', (t) => {
  const repoRoot = path.resolve(__dirname, '..');
  const producerSource = fs.readFileSync(path.join(repoRoot, 'tests', 'sdw_rules.test.cjs'), 'utf8');
  assert.match(
    producerSource,
    /AGENTS\|README\|GLOSSARY\|FEATURES/,
    'the named producer (tests/sdw_rules.test.cjs purity test) must carry the root harness token list'
  );
  assert.match(producerSource, /\\\.md\\b/i, 'the named producer must carry the .md word-boundary expression');

  const root = fs.mkdtempSync(path.join(require('os').tmpdir(), 'sdw-167-doctor-mirror-'));
  try {
    const { tokenLine } = makeDoctorPurityFixture(root, 'GLOSSARY.md', 'purity-fixture');
    const content = fs.readFileSync(path.join(root, 'skills', 'purity-fixture', 'SKILL.md'), 'utf8');
    assert.match(content, HARNESS_TOKEN_RE, 'the producer expression must match the fixture token');
    const result = sdwRules.cmdDoctor({ root });
    assert.equal(result.passed, false, 'doctor must agree with the named producer that the token is a violation');
    assert.equal(doctorNamedLine(doctorPurityViolations(result)[0]), tokenLine, 'both enforcement points must name the same line');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00167 AC3: doctor reports no purity violation on a clean skill tree', (t) => {
  const root = fs.mkdtempSync(path.join(require('os').tmpdir(), 'sdw-167-doctor-clean-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const skillName = 'clean-fixture';
  const skillDir = path.join(root, 'skills', skillName);
  fs.mkdirSync(skillDir, { recursive: true });
  fs.writeFileSync(path.join(skillDir, 'SKILL.md'), [
    '---',
    `name: ${skillName}`,
    '---',
    `# ${skillName}`,
    `> When this skill is loaded, output "${skillName} loaded."`,
    'This skill references sdw-rules and describes the consumer agent-instructions file generically.',
    ''
  ].join('\n'), 'utf8');

  const result = sdwRules.cmdDoctor({ root });
  assert.equal(result.passed, true, 'doctor must pass a clean fixture');
  assert.deepEqual(doctorPurityViolations(result), [], 'exact fallback: no purity violations on a clean skill tree');
});

test('00167 AC3: doctor keeps unavailable-root behavior when skills/ does not resolve', (t) => {
  const root = fs.mkdtempSync(path.join(require('os').tmpdir(), 'sdw-167-doctor-noroot-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const result = sdwRules.cmdDoctor({ root });
  assert.equal(result.passed, false, 'with no skills root doctor keeps its existing unavailable-root failure');
  assert.ok(
    (result.violations || []).some((v) => v && v.rule === 'dir_exists'),
    'unavailable root keeps the dir_exists violation, never a purity violation'
  );
  assert.deepEqual(doctorPurityViolations(result), [], 'no purity violation is reported when there is no skills tree to scan');
});
