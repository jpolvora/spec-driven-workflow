'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');

const secChecks = require('../skills/sdw-security-checks/scripts/sdw_security_checks.cjs');
const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const codeReview = require('../skills/sdw-code-review/scripts/sdw_code_review.cjs');

function initGitRepo(dir) {
  execSync('git init -q -b main', { cwd: dir, stdio: 'ignore' });
  execSync('git config user.' + 'name "Test"', { cwd: dir, stdio: 'ignore' });
  execSync('git config user.' + 'email "' + 'tester@corp' + '.local"', { cwd: dir, stdio: 'ignore' });
}
function gitCommit(dir, message) {
  execSync('git add -A', { cwd: dir, stdio: 'ignore' });
  execSync(`git commit -q -m "${message}"`, { cwd: dir, stdio: 'ignore' });
}

// Spec 027: wire the deterministic judge stub for unattended runs past Step 4.
require('./fixtures/judge_env.cjs').installJudgeEnv();

test('sdw-security-checks - AC1 & AC2: Tier 1 SKILL.md layout and announcement banner', () => {
  const skillPath = path.resolve(__dirname, '../skills/sdw-security-checks/SKILL.md');
  assert.strictEqual(fs.existsSync(skillPath), true, 'SKILL.md must exist');

  const content = fs.readFileSync(skillPath, 'utf8');
  const lines = content.split(/\r?\n/);
  assert.ok(lines.length <= 150, `SKILL.md line count (${lines.length}) must be <= 150`);
  assert.ok(content.includes('> When this skill is loaded, output "sdw-security-checks loaded."'), 'Must contain exact loaded banner');
});

test('sdw-security-checks - AC14: Reference documentation catalog', () => {
  const catalogPath = path.resolve(__dirname, '../skills/sdw-security-checks/references/pattern_catalog.md');
  const contractPath = path.resolve(__dirname, '../skills/sdw-security-checks/references/integration_contract.md');
  assert.strictEqual(fs.existsSync(catalogPath), true, 'pattern_catalog.md must exist');
  assert.strictEqual(fs.existsSync(contractPath), true, 'integration_contract.md must exist');

  const catalogContent = fs.readFileSync(catalogPath, 'utf8');
  assert.ok(catalogContent.includes('AKIA'), 'Catalog must include AWS patterns');
  assert.ok(catalogContent.includes('allowlist secret'), 'Catalog must describe allowlist secret pragma');
  assert.ok(catalogContent.includes('.env'), 'Catalog must describe sensitive files');
});

test('sdw-security-checks - AC3 & AC4: securityChecksEnabled config schema and validation', () => {
  // Default config has securityChecksEnabled: false
  assert.strictEqual(sdwConfig.DEFAULT_CONFIG.securityChecksEnabled, false);

  // Valid boolean config
  const validRes = sdwConfig.validateConfigSchema({
    specsDir: '{projectRoot}/.sdw/specs',
    securityChecksEnabled: true
  });
  assert.strictEqual(validRes.valid, true);

  // Invalid non-boolean config must fail validation
  const invalidRes = sdwConfig.validateConfigSchema({
    specsDir: '{projectRoot}/.sdw/specs',
    securityChecksEnabled: 'true' // string instead of boolean
  });
  assert.strictEqual(invalidRes.valid, false);
  assert.ok(invalidRes.errors.some(e => e.includes('securityChecksEnabled') && e.includes('must be a boolean')));
});

test('sdw-security-checks - AC8 & AC13: HIGH severity leaks detection and raw secret redaction', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-sec-test-'));
  try {
    execSync('git init', { cwd: tmpDir, stdio: 'ignore' });
    execSync('git config user.' + 'name "Test"', { cwd: tmpDir, stdio: 'ignore' });
    execSync('git config user.email "test@example.com"', { cwd: tmpDir, stdio: 'ignore' });

    // Create a file containing an AWS key and a Slack token
    const fakeKey = 'AKIA' + '1234567890ABCDEF';
    const fakeSlack = 'xoxb-' + '1234567890' + '12-12345678' + '90123-abcdefghijklmnopqrstuvwx';
    fs.writeFileSync(path.join(tmpDir, 'service.js'), `
      const awsKey = "${fakeKey}";
      const slack = "${fakeSlack}";
    `, 'utf8');

    const result = secChecks.scan({ root: tmpDir, staged: false });
    assert.strictEqual(result.exitCode, 1, 'HIGH severity finding must cause exit code 1');
    assert.strictEqual(result.severityCounts.high >= 2, true, 'Must detect at least 2 HIGH findings');

    // Verify raw secret values are NOT in the findings objects (AC13)
    for (const f of result.findings) {
      assert.ok(f.file, 'Finding must contain file path');
      assert.ok(f.line, 'Finding must contain line number');
      assert.ok(f.type, 'Finding must contain type');
      assert.ok(f.severity, 'Finding must contain severity');
      assert.strictEqual(f.raw, undefined, 'Finding must NOT contain raw secret field');
      assert.strictEqual(JSON.stringify(f).includes(fakeKey), false, 'Report must not leak raw secret key');
      assert.strictEqual(JSON.stringify(f).includes(fakeSlack), false, 'Report must not leak raw slack token');
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-security-checks - False-positive suppression via allowlist secret pragma', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-sec-test-pragma-'));
  try {
    execSync('git init', { cwd: tmpDir, stdio: 'ignore' });
    execSync('git config user.' + 'name "Test"', { cwd: tmpDir, stdio: 'ignore' });
    execSync('git config user.email "test@example.com"', { cwd: tmpDir, stdio: 'ignore' });

    const fakeKey = 'AKIA' + '9999999999ZZZZZZ';
    fs.writeFileSync(path.join(tmpDir, 'mock.js'), `
      const TEST_KEY = "${fakeKey}"; // pragma: allowlist secret
    `, 'utf8');

    const result = secChecks.scan({ root: tmpDir, staged: false });
    assert.strictEqual(result.exitCode, 0, 'Suppressed secret line must not trigger finding');
    assert.strictEqual(result.severityCounts.high, 0);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-security-checks - AC10: MEDIUM severity warnings do not block by default', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-sec-test-medium-'));
  try {
    execSync('git init', { cwd: tmpDir, stdio: 'ignore' });
    execSync('git config user.' + 'name "Test"', { cwd: tmpDir, stdio: 'ignore' });
    execSync('git config user.email "test@example.com"', { cwd: tmpDir, stdio: 'ignore' });

    // Bearer token is MEDIUM severity
    fs.writeFileSync(path.join(tmpDir, 'request.js'), `
      const auth = "${'Bearer ' + '12345678' + '90123456' + '78901234' + '56789012' + '34567890'}";
    `, 'utf8');

    const result = secChecks.scan({ root: tmpDir, staged: false, failOn: 'high' });
    assert.strictEqual(result.exitCode, 0, 'MEDIUM severity findings must not block when failOn is high');
    assert.strictEqual(result.severityCounts.medium >= 1, true);

    // When failOn is medium, it blocks
    const resultFailMedium = secChecks.scan({ root: tmpDir, staged: false, failOn: 'medium' });
    assert.strictEqual(resultFailMedium.exitCode, 1, 'MEDIUM severity findings must block when failOn is medium');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-security-checks - Sensitive filenames detection', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-sec-test-files-'));
  try {
    execSync('git init', { cwd: tmpDir, stdio: 'ignore' });
    execSync('git config user.' + 'name "Test"', { cwd: tmpDir, stdio: 'ignore' });
    execSync('git config user.email "test@example.com"', { cwd: tmpDir, stdio: 'ignore' });

    fs.writeFileSync(path.join(tmpDir, '.env'), 'VAR=SECRET', 'utf8');
    fs.writeFileSync(path.join(tmpDir, 'credentials.json'), '{}', 'utf8');

    const result = secChecks.scan({ root: tmpDir, staged: false });
    assert.strictEqual(result.exitCode, 1);
    const types = result.findings.map(f => f.type);
    assert.ok(types.some(t => t.includes('.env')), 'Must detect .env');
    assert.ok(types.some(t => t.includes('Credentials file')), 'Must detect credentials.json');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-security-checks - AC15: Staged diff scanning', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-sec-test-staged-'));
  try {
    execSync('git init', { cwd: tmpDir, stdio: 'ignore' });
    execSync('git config user.' + 'name "Test"', { cwd: tmpDir, stdio: 'ignore' });
    execSync('git config user.email "test@example.com"', { cwd: tmpDir, stdio: 'ignore' });

    // Initial clean commit
    fs.writeFileSync(path.join(tmpDir, 'readme.txt'), 'Hello', 'utf8');
    execSync('git add readme.txt', { cwd: tmpDir, stdio: 'ignore' });
    execSync('git commit -m "initial"', { cwd: tmpDir, stdio: 'ignore' });

    // Empty staged set: exit 0
    const emptyResult = secChecks.scan({ root: tmpDir, staged: true });
    assert.strictEqual(emptyResult.exitCode, 0);
    assert.strictEqual(emptyResult.empty, true);

    // Stage a secret
    const fakeKey = 'AKIA' + 'ABCDEF0123456789';
    fs.writeFileSync(path.join(tmpDir, 'api.js'), `const key = "${fakeKey}";`, 'utf8');
    execSync('git add api.js', { cwd: tmpDir, stdio: 'ignore' });

    const stagedResult = secChecks.scan({ root: tmpDir, staged: true });
    assert.strictEqual(stagedResult.exitCode, 1);
    assert.strictEqual(stagedResult.severityCounts.high, 1);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-security-checks - AC9: Fail-closed on scanner execution error', () => {
  const invalidDir = path.join(os.tmpdir(), 'non-existent-sdw-dir-' + Date.now());
  const result = secChecks.scan({ root: invalidDir });
  assert.strictEqual(result.exitCode, 2, 'Execution failure must exit code 2 (fail-closed)');
  assert.ok(result.error);
});

test('sdw-security-checks - AC18: .gitignore advisories', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-sec-test-gi-'));
  try {
    execSync('git init', { cwd: tmpDir, stdio: 'ignore' });
    fs.writeFileSync(path.join(tmpDir, '.gitignore'), 'node_modules\n', 'utf8');

    const result = secChecks.scan({ root: tmpDir, staged: false });
    assert.strictEqual(result.exitCode, 0);
    assert.ok(result.advisories.length > 0, 'Must produce advisories for missing secrets patterns');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-security-checks - AC6, AC8, AC12: sdw-run security gate enforcement & bypass', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-run-sec-'));
  try {
    execSync('git init', { cwd: tmpDir, stdio: 'ignore' });
    execSync('git config user.' + 'name "Test"', { cwd: tmpDir, stdio: 'ignore' });
    execSync('git config user.email "test@example.com"', { cwd: tmpDir, stdio: 'ignore' });

    // Initialize sdw layout
    sdwConfig.cmdInit({ root: tmpDir, force: true });

    // Create a dummy spec
    const specPath = path.join(tmpDir, '.sdw', 'specs', 'dummy-sec.md');
    fs.writeFileSync(specPath, `---
slug: dummy-sec
title: Dummy Sec Spec
---
# Dummy Sec Spec

Spec for testing security checks gate.

## Implementation Plan

## Acceptance Criteria
- AC1: The system shall pass.
## Notes
None
## Out of Scope
| Feature | Reason |
|---|---|
| None | None |
## Assumptions & Open Questions
| Assumption | Chosen default | Rationale | Confirmed |
|---|---|---|---|
| None | None | None | y |
## Definition of Ready (DoR)
| Readiness Item | Requirement | Verification Method |
|---|---|---|
| None | None | None |
## Validation & Observation Notes
### Telemetry & Observable Signals
None
### Negative & Failing Test Scenarios
None
`, 'utf8');

    // Initial commit
    execSync('git add -A', { cwd: tmpDir, stdio: 'ignore' });
    execSync('git commit -m "initial commit"', { cwd: tmpDir, stdio: 'ignore' });

    // Configure securityChecksEnabled: true and command mode implementation
    const configPath = path.join(tmpDir, '.sdw', 'config.json');
    const cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    cfg.securityChecksEnabled = true;
    cfg.implementation = {
      mode: 'command',
      segregateTests: false,
      command: 'node -e "const fs = require(\'fs\'); fs.appendFileSync(\'leak.js\', \'// touched by the task\\n\'); fs.writeFileSync(process.env.SDW_EVIDENCE_FILE, JSON.stringify({ taskId: process.env.SDW_TASK_ID, status: \'success\', acIds: [\'AC1\'], filesChanged: [\'leak.js\'], summary: \'leak\' }));"'
    };
    fs.writeFileSync(configPath, JSON.stringify(cfg, null, 2), 'utf8');

    // Stage a secret
    const fakeKey = 'AKIA' + 'BLOCKTHISKEY1234';
    fs.writeFileSync(path.join(tmpDir, 'leak.js'), `const k = "${fakeKey}";`, 'utf8');
    execSync('git add leak.js', { cwd: tmpDir, stdio: 'ignore' });

    // Run orchestrator - must be BLOCKED by security gate (AC8)
    const runBlockedCode = sdwRun.cmdRun({
      specPath,
      root: tmpDir,
      minScore: 0,
      skipReview: true,
      skipPr: true
    });
    assert.strictEqual(runBlockedCode, 1, 'Must be blocked with exit code 1');

    // Run with --skip-security - must bypass gate and succeed (AC12)
    const runBypassCode = sdwRun.cmdRun({
      specPath,
      root: tmpDir,
      minScore: 0,
      skipSecurity: true,
      skipReview: true,
      skipPr: true
    });
    assert.strictEqual(runBypassCode, 0, 'Must succeed when --skip-security is provided');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00385 AC1: machine details produce structured redacted findings', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-sec-00385-ac1-'));
  try {
    initGitRepo(tmpDir);
    fs.writeFileSync(path.join(tmpDir, 'machine.txt'), [
      'path=' + '/home/' + 'alice/projects/secret/app.js',
      'win=C:\\Users\\' + 'bob\\private\\file.txt',
      'host=' + '192.168.' + '1.5 mac=' + '00:11:22:' + '33:44:55',
      'hostname=' + 'devbox-7 ' + 'username=' + 'alice',
      'user.' + 'email=' + 'alice@' + 'corp.local'
    ].join('\n'));
    const result = secChecks.scan({ root: tmpDir });
    const types = result.findings.map(f => f.type);
    for (const expected of ['Absolute home path', 'Private IP address', 'MAC address', 'Hostname', 'Username', 'Local git identity']) {
      assert.ok(types.includes(expected), `missing ${expected}: ${types.join(',')}`);
    }
    for (const f of result.findings) {
      assert.deepStrictEqual(Object.keys(f).sort(), ['file', 'line', 'severity', 'type']);
    }
    const serialized = JSON.stringify(result);
    assert.ok(!serialized.includes('/home/alice'), 'raw home path must not appear');
    assert.ok(!serialized.includes('192.168.' + '1.5'), 'raw private IP must not appear');
    assert.ok(!serialized.includes('00:11:22:' + '33:44:55'), 'raw MAC must not appear');
    assert.ok(!serialized.includes(tmpDir.replace(/\\/g, '/')), 'absolute root must not appear');
  } finally { fs.rmSync(tmpDir, { recursive: true, force: true }); }
});

test('00385 AC2: PII patterns and expanded credential stores are detected', () => {
  const findings = secChecks.scanText([
    'mail=' + 'alice@' + 'corp.local phone=+55 11 ' + '98765-4321',
    'cpf=' + '123.456.' + '789-09 cnpj=' + '12.345.678/' + '0001-95',
    'card=4111 1111 ' + '1111 1111 badcard=' + '1234 5678 ' + '9012 3456',
    'npm=' + 'npm_' + '12345678' + '78901234' + '56789012' + '34567890' + '1234 pypi-' + '12345678' + '90abcdef'
  ].join('\n'), 'pii.txt');
  const types = findings.map(f => f.type);
  for (const expected of ['Email address', 'Phone number', 'Credit card number', 'npm Token', 'PyPI Token']) {
    assert.ok(types.includes(expected), `missing ${expected}: ${types.join(',')}`);
  }
  assert.ok(findings.filter(f => f.type === 'Credit card number').length === 1, 'Luhn-invalid card shape must not flag');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-sec-00385-ac2-'));
  try {
    initGitRepo(tmpDir);
    for (const name of ['.npmrc', '.netrc', '.pypirc', 'terraform.tfstate', 'my-service-account.json', 'kubeconfig']) {
      fs.writeFileSync(path.join(tmpDir, name), '{}');
    }
    const result = secChecks.scan({ root: tmpDir });
    const fileTypes = result.findings.map(f => `${f.file}:${f.type}`);
    for (const name of ['.npmrc', '.netrc', '.pypirc', 'terraform.tfstate', 'my-service-account.json', 'kubeconfig']) {
      assert.ok(fileTypes.some(t => t.startsWith(`${name}:`)), `missing sensitive file ${name}: ${fileTypes.join(',')}`);
    }
    assert.strictEqual(result.exitCode, 1);
  } finally { fs.rmSync(tmpDir, { recursive: true, force: true }); }
});

test('00385 AC3: branch range, deleted paths, metadata, branch name and PR inputs scan fail-closed', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-sec-00385-ac3-'));
  try {
    initGitRepo(tmpDir);
    fs.writeFileSync(path.join(tmpDir, 'base.txt'), 'clean');
    gitCommit(tmpDir, 'base');
    execSync('git checkout -q -b feature/leak', { cwd: tmpDir, stdio: 'ignore' });
    fs.writeFileSync(path.join(tmpDir, 'gone.js'), 'const k = "' + 'AKIA' + '1234567890ABCDEF";');
    gitCommit(tmpDir, 'add then remove secret');
    fs.rmSync(path.join(tmpDir, 'gone.js'));
    gitCommit(tmpDir, 'wrote ' + '/home/' + 'alice/notes.txt locally');
    fs.writeFileSync(path.join(tmpDir, 'clean.txt'), 'clean');
    gitCommit(tmpDir, 'clean work');

    const ranged = secChecks.scan({ root: tmpDir, range: 'main..HEAD' });
    assert.ok(ranged.findings.some(f => f.file === 'gone.js' && f.type === 'AWS Access Key'),
      `added-then-deleted secret must be found: ${JSON.stringify(ranged.findings)}`);
    assert.ok(ranged.findings.some(f => f.file.includes('metadata') && f.type === 'Absolute home path'),
      `commit-message home path must be found: ${JSON.stringify(ranged.findings)}`);
    assert.ok(ranged.findings.some(f => f.file.includes('metadata') && f.type === 'Email address'),
      'author/committer metadata email must be scanned');

    const inputs = secChecks.scan({
      root: tmpDir, base: 'main', head: 'HEAD',
      branchName: 'feat-' + '192.168.' + '9.9', prTitle: 'ship it', prBody: 'contact ' + 'alice@' + 'corp.local'
    });
    assert.ok(inputs.findings.some(f => f.file === '(branch name)' && f.type === 'Private IP address'));
    assert.ok(inputs.findings.some(f => f.file === '(pr body)' && f.type === 'Email address'));

    const invalid = secChecks.scan({ root: tmpDir, range: 'no-such-ref..HEAD' });
    assert.strictEqual(invalid.exitCode, 2, 'unresolvable range must fail closed');
  } finally { fs.rmSync(tmpDir, { recursive: true, force: true }); }
});

test('00385 AC5+AC8+AC9: public visibility upgrades PII/machine findings; private default-off docs align', () => {
  const text = 'mail=' + 'alice@' + 'corp.local host=' + '10.0.' + '0.9';
  const priv = secChecks.scanText(text, 'x.txt');
  assert.ok(priv.every(f => f.severity === 'medium'), `private severities: ${JSON.stringify(priv)}`);
  const pub = secChecks.scanText(text, 'x.txt', { visibility: 'public' });
  assert.ok(pub.length > 0 && pub.every(f => f.severity === 'high'), `public severities: ${JSON.stringify(pub)}`);

  assert.strictEqual(sdwConfig.DEFAULT_CONFIG.securityChecksEnabled, false, 'schema default stays false (default-off)');
  const shipProtocol = fs.readFileSync(path.resolve(__dirname, '../skills/sdw-ship-pr/references/ship_protocol.md'), 'utf8');
  assert.ok(/securityChecksEnabled` \| boolean \| false \|/.test(shipProtocol), 'ship_protocol default must match schema false');
  assert.ok(shipProtocol.includes('public'), 'ship_protocol must describe public-repo policy');
  const catalog = fs.readFileSync(path.resolve(__dirname, '../skills/sdw-security-checks/references/pattern_catalog.md'), 'utf8');
  assert.ok(catalog.includes('MAC address') && catalog.includes('Luhn') && catalog.includes('.npmrc'), 'catalog must describe new families');
});

test('00385 AC6: shared redaction scrubs scanner text, code-review hunks, and keeps findings clean', () => {
  const raw = 'key ' + 'AKIA' + '1234567890ABCDEF' + ' home ' + '/home/' + 'alice/secret mail ' + 'alice@' + 'corp.local ip ' + '192.168.' + '1.5';
  const redacted = secChecks.redactText(raw);
  for (const secret of ['AKIA' + '1234567890ABCDEF', '/home/alice', 'alice@' + 'corp.local', '192.168.' + '1.5']) {
    assert.ok(!redacted.includes(secret), `redacted text leaked ${secret}: ${redacted}`);
  }
  const hunk = codeReview.buildHunk([`const k = "${'AKIA' + '1234567890ABCDEF'}"; // ${'alice@' + 'corp.local'} ${'/home/' + 'alice/x'}`], 1);
  assert.ok(!hunk.includes('AKIA' + '1234567890ABCDEF') && !hunk.includes('alice@' + 'corp.local') && !hunk.includes('/home/alice'),
    `hunk leaked raw value: ${hunk}`);
});

test('00385 AC7: run-state artifacts use portable {projectRoot} tokens, no absolute paths', () => {
  // Tokenization applies to developer-machine roots under home; /tmp roots
  // intentionally keep absolute anchored paths (existing contracts).
  const tmpDir = fs.mkdtempSync(path.join(os.homedir(), '.sdw-sec-00385-ac7-'));
  try {
    const state = stateManager.createRunState({
      root: tmpDir, runId: 'run-00385-portable', slug: 'portable-spec',
      specPath: '.sdw/specs/portable-spec.md'
    });
    stateManager.updateStepState(tmpDir, 'run-00385-portable', 4, 'in_progress', { note: `wrote ${tmpDir}/out ${'AKIA' + '1234567890ABCDEF'}` });
    const filePath = stateManager.getStateFilePath(tmpDir, 'run-00385-portable');
    const onDisk = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(onDisk);
    assert.strictEqual(parsed.projectRoot, '{projectRoot}');
    assert.strictEqual(parsed.specPath, '.sdw/specs/portable-spec.md');
    assert.ok(!onDisk.includes(tmpDir.replace(/\\/g, '/')), 'state file must not contain absolute root');
    assert.ok(!onDisk.includes('AKIA' + '1234567890ABCDEF'), 'state file must not contain raw secret');
    assert.ok(state.runId === 'run-00385-portable');
  } finally { fs.rmSync(tmpDir, { recursive: true, force: true }); }
});

test('00385 gate fix: worktree scan skips untracked state artifacts, still reports tracked legacy artifacts', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-sec-00385-files-'));
  try {
    initGitRepo(tmpDir);
    fs.mkdirSync(path.join(tmpDir, '.sdw', 'state', 'run-x'), { recursive: true });
    // Tracked legacy artifact (committed before path normalization, AC7).
    fs.writeFileSync(path.join(tmpDir, '.sdw', 'state', 'run-x', 'legacy.md'), 'spec=' + '/home/' + 'alice/project/.sdw/specs/x.md\n');
    gitCommit(tmpDir, 'tracked legacy state artifact');
    // Untracked runtime artifact of the current run (prompt/state shape).
    fs.writeFileSync(path.join(tmpDir, '.sdw', 'state', 'run-x', 'task.prompt.md'), 'spec=' + '/home/' + 'alice/project/.sdw/specs/x.md\n');
    fs.writeFileSync(path.join(tmpDir, 'clean.js'), 'const ok = 1;\n');

    const project = secChecks.scan({ root: tmpDir });
    assert.ok(!project.findings.some(f => f.file.endsWith('task.prompt.md')),
      `untracked state artifact must be skipped: ${JSON.stringify(project.findings)}`);
    assert.ok(project.findings.some(f => f.file.endsWith('legacy.md') && f.type === 'Absolute home path'),
      `tracked legacy artifact must still be reported: ${JSON.stringify(project.findings)}`);

    // Explicit files mode still scans exactly the listed files.
    const scoped = secChecks.scan({ root: tmpDir, files: ['clean.js'] });
    assert.strictEqual(scoped.exitCode, 0);
    assert.strictEqual(scoped.mode, 'files');
    fs.writeFileSync(path.join(tmpDir, 'bad.js'), 'const k = "' + 'AKIA' + '1234567890ABCDEF";\n');
    const scopedBad = secChecks.scan({ root: tmpDir, files: ['bad.js'] });
    assert.strictEqual(scopedBad.exitCode, 1, 'leak inside a listed file must still block');
    assert.ok(scopedBad.findings.some(f => f.file === 'bad.js' && f.type === 'AWS Access Key'));

    // 00500 opt-in excludeStateDir: worktree scan skips tracked state artifacts
    // only when requested, while real leaks outside stateDir still block.
    const excluded = secChecks.scan({ root: tmpDir, excludeStateDir: true });
    assert.ok(!excluded.findings.some(f => f.file.startsWith('.sdw/state/')),
      'opt-in excludeStateDir must skip tracked and untracked state artifacts');
    assert.ok(excluded.findings.some(f => f.file === 'bad.js' && f.type === 'AWS Access Key'),
      'opt-in excludeStateDir must still block real leaks outside stateDir');
    assert.strictEqual(excluded.exitCode, 1);
  } finally { fs.rmSync(tmpDir, { recursive: true, force: true }); }
});

test('00385 CR: path-like free-form state strings are always redacted after normalization', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.homedir(), '.sdw-sec-00385-cr-'));
  try {
    const secret = 'AKIA' + '1234567890ABCDEF';
    const email = 'alice@' + 'corp.local';
    const homePath = '/home/' + 'alice/secret-notes.txt';
    const note = ['wrote', tmpDir + '/.sdw/state/notes.md', 'key', secret, 'mail', email, 'home', homePath].join(' ');

    const sanitized = stateManager.sanitizeForPersist(note, tmpDir);
    assert.ok(!sanitized.includes(secret), `secret persisted: ${sanitized}`);
    assert.ok(!sanitized.includes(email), `email persisted: ${sanitized}`);
    assert.ok(!sanitized.includes(homePath), `home path persisted: ${sanitized}`);
    assert.ok(!sanitized.includes(tmpDir.replace(/\\/g, '/')), `absolute root persisted: ${sanitized}`);
    assert.ok(sanitized.includes('/.sdw/state/notes.md'), `path tail should survive normalization: ${sanitized}`);

    stateManager.createRunState({ root: tmpDir, runId: 'run-00385-cr', slug: 'cr-spec', specPath: '.sdw/specs/cr-spec.md' });
    stateManager.updateStepState(tmpDir, 'run-00385-cr', 4, 'in_progress', { note });
    const onDisk = fs.readFileSync(stateManager.getStateFilePath(tmpDir, 'run-00385-cr'), 'utf8');
    for (const raw of [secret, email, homePath, tmpDir.replace(/\\/g, '/')]) {
      assert.ok(!onDisk.includes(raw), `persisted state leaked: ${raw}`);
    }
  } finally { fs.rmSync(tmpDir, { recursive: true, force: true }); }
});
