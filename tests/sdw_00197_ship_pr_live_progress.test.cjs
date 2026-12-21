'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');

const sdwShipPr = require('../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');

function setupWorkspace(overrides = {}) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00197-ship-'));
  const sdwDir = path.join(tmpDir, '.sdw');
  fs.mkdirSync(path.join(sdwDir, 'state'), { recursive: true });
  const config = {
    scmProvider: 'none',
    baseBranch: 'master',
    pushDelivery: false,
    scmCodeReviewEnabled: false,
    requiredBuild: false,
    runAllTests: false,
    securityChecksEnabled: false,
    ...overrides
  };
  fs.writeFileSync(path.join(sdwDir, 'config.json'), JSON.stringify(config, null, 2), 'utf8');
  return { tmpDir, sdwDir, config };
}

test('00197 AC3: resolveShipPrLogPath exports the documented template', () => {
  assert.equal(typeof sdwShipPr.resolveShipPrLogPath, 'function', 'sdw-ship-pr must export resolveShipPrLogPath');
  const root = '/tmp/proj';
  const stateDir = path.join(root, '.sdw', 'state');
  const p = sdwShipPr.resolveShipPrLogPath(root, { stateDir: '{projectRoot}/.sdw/state' }, 'run-42');
  assert.equal(p, path.join(stateDir, 'ship-pr-run-42.log'));
});

test('00197 AC3: runShipPr with runId tees log lines to the documented file', async () => {
  const { tmpDir, config } = setupWorkspace();
  try {
    const stateDir = path.join(tmpDir, '.sdw', 'state');
    fs.writeFileSync(path.join(stateDir, 'run-tee-1.state.json'), JSON.stringify({ runId: 'run-tee-1', status: 'completed', score: 10, steps: { 4: { status: 'completed' }, 6: { status: 'completed' }, 7: { status: 'completed' }, 8: { status: 'in_progress' } } }), 'utf8');
    await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      runId: 'run-tee-1',
      head: 'develop',
      base: 'master',
      dryRun: false
    });
    const logPath = path.join(stateDir, 'ship-pr-run-tee-1.log');
    assert.ok(fs.existsSync(logPath), `expected tee log at ${logPath}`);
    const content = fs.readFileSync(logPath, 'utf8');
    assert.match(content, /ship-pr-run-tee-1\.log/, 'opening line must name the active log path');
    assert.ok(content.endsWith('\n'), 'tee log lines end with a real newline so tail -f sees separate lines');
    assert.ok(!content.includes('\\n'), 'tee log must not contain literal backslash-n separators');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00197 AC3: runShipPr with spec slug (no runId) tees to slug path', async () => {
  const { tmpDir, config } = setupWorkspace();
  try {
    const stateDir = path.join(tmpDir, '.sdw', 'state');
    await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      spec: 'my-spec',
      head: 'develop',
      base: 'master',
      dryRun: false
    });
    const logPath = path.join(stateDir, 'ship-pr-my-spec.log');
    assert.ok(fs.existsSync(logPath), `expected tee log at ${logPath}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00197 AC10: dry-run writes no log file', async () => {
  const { tmpDir, config } = setupWorkspace();
  try {
    const stateDir = path.join(tmpDir, '.sdw', 'state');
    await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      spec: 'dry-spec',
      head: 'develop',
      base: 'master',
      dryRun: true
    });
    const logPath = path.join(stateDir, 'ship-pr-run-dry.log');
    assert.equal(fs.existsSync(logPath), false, 'dry-run must not create a log file');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00197 AC10: no identity writes no log file', async () => {
  const { tmpDir, config } = setupWorkspace();
  try {
    const stateDir = path.join(tmpDir, '.sdw', 'state');
    await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      dryRun: false
    });
    const entries = fs.readdirSync(stateDir).filter(f => f.startsWith('ship-pr-'));
    assert.equal(entries.length, 0, 'no identity must not create a ship-pr log file');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00197 AC9: unwritable state dir does not abort ship', async () => {
  const { tmpDir, config } = setupWorkspace();
  try {
    // make state dir a file to force write failure
    const statePath = path.join(tmpDir, '.sdw', 'state');
    fs.rmSync(statePath, { recursive: true, force: true });
    fs.writeFileSync(statePath, 'not-a-dir', 'utf8');
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      spec: 'unwritable-spec',
      head: 'develop',
      base: 'master',
      dryRun: false
    });
    assert.ok(report, 'ship must still return a report when log cannot be written');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// sdw-run delegation tests
function writeDemoSpec(root) {
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  const title = 'Demo spec';
  const lines = [
    '---',
    'id: null',
    'slug: demo',
    `title: ${JSON.stringify(title)}`,
    'source: local',
    'type: feature',
    'status: draft',
    'specDate: 2026-12-21',
    '---',
    `# ${title}`,
    '',
    'Goal: Demonstrate Step 8 delivery delegation.',
    'Why: The live-progress suite needs a valid canonical specification.',
    'User-visible change: Delegation announces its progress log path.',
    'Scope: Step 8 delivery delegation only.',
    'Out of scope: unrelated workflow features.',
    'Human-owned decisions: the delegation log path template.',
    '',
    '## Implementation Plan',
    '',
    '### Steps',
    '',
    '1. Delegate delivery to sdw-ship-pr.',
    '   Done when: the delegation completes with a report.',
    '',
    'Exact files and symbols: `skills/sdw-run/scripts/sdw_run.cjs`.',
    '',
    '### Acceptance Criteria',
    '',
    '- AC1: The system shall delegate delivery to sdw-ship-pr and report the result.',
    '',
    '## Invariants & Edge Cases',
    '',
    '- Producers: sdw-run Step 8 delegation.',
    '- Consumers: the operator terminal and the ship-pr log file.',
    '- Ordering keys: n/a because this fixture has one delegation attempt.',
    '- Legacy data: n/a because this fixture creates no legacy records.',
    '- Multi-attempt and failure-after-success sequences: n/a because this fixture runs one successful delegation.',
    '',
    '### Negative scenarios',
    '',
    '- A child failure keeps the existing Step 8 failure state and return code.',
    '',
    '### Validation commands',
    '',
    '- `node --check skills/sdw-run/scripts/sdw_run.cjs`',
    ''
  ];
  fs.writeFileSync(path.join(specsDir, 'demo.md'), lines.join('\n'), 'utf8');
}

test('00197 AC2/AC4: sdw-run delegation announces log path and completion line', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00197-run-'));
  try {
    writeDemoSpec(root);
    fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({ scmProvider: 'none', prePrDiscovery: 'block' }, null, 2), 'utf8');
    const realSkillsRoot = path.join(__dirname, '..', 'skills');
    const fakeRoot = path.join(root, 'fake-skills');
    fs.mkdirSync(fakeRoot, { recursive: true });
    for (const entry of fs.readdirSync(realSkillsRoot)) {
      if (!entry.startsWith('sdw-')) continue;
      const realEntry = path.join(realSkillsRoot, entry);
      if (!fs.statSync(realEntry).isDirectory()) continue;
      if (entry === 'sdw-ship-pr') continue;
      fs.symlinkSync(realEntry, path.join(fakeRoot, entry), 'dir');
    }
    const fakeShipDir = path.join(fakeRoot, 'sdw-ship-pr', 'scripts');
    fs.mkdirSync(fakeShipDir, { recursive: true });
    fs.writeFileSync(path.join(fakeRoot, 'sdw-ship-pr', 'SKILL.md'), '# fake\n', 'utf8');
    fs.writeFileSync(path.join(fakeShipDir, 'sdw_ship_pr.cjs'), [
      "'use strict';",
      "process.stderr.write('[sdw-ship-pr] progress line\\n');",
      "const report = { success: true, shipStatus: 'delivered', blocking: false, pushed: false, pullRequest: { number: 1, url: 'u', head: 'h', base: 'b', reused: false, dryRun: false } };",
      "console.log(JSON.stringify(report));",
      ''
    ].join('\n'), 'utf8');

    const runId = `run-${Date.now()}-demo`;
    const chunks = [];
    const origLog = console.log;
    const origError = console.error;
    console.log = (...a) => chunks.push(a.join(' '));
    console.error = (...a) => chunks.push(a.join(' '));
    let exitCode;
    try {
      exitCode = sdwRun.cmdRun({
        root,
        specPath: '.sdw/specs/demo.md',
        runId,
        skillsRoot: fakeRoot,
        minScore: 0,
        skipReview: true,
        skipPr: false,
        implementation: {
          mode: 'command',
          segregateTests: false,
          command: `node -e "const fs=require('fs'); fs.writeFileSync(process.env.SDW_EVIDENCE_FILE, JSON.stringify({ taskId: process.env.SDW_TASK_ID, acIds: ['AC1'], filesChanged: ['.sdw/specs/demo.md'], summary: 'done' }));"`
        },
        scoring: { judgeCommand: `node ${path.resolve(__dirname, 'fixtures', 'judge_stub.cjs')} {promptFile} {verdictFile} all` }
      });
    } finally {
      console.log = origLog;
      console.error = origError;
    }
    const output = chunks.join('\n');
    const stateDir = path.join(root, '.sdw', 'state');
    const logPath = path.join(stateDir, `ship-pr-${runId}.log`);
    assert.match(output, /ship-pr-.*\.log/, 'delegation must announce pollable log path');
    assert.match(output, /\[sdw-run Step 8\].*finished after .*\((?:exit|signal)/i, 'completion line must carry elapsed and status');
    assert.equal(exitCode, 0);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// AC5: long synchronous ship-pr commands log finished-after / failed-after.
test('00197 AC5: runAllTests test gate logs finished-after on success', async () => {
  const { tmpDir, config } = setupWorkspace({ runAllTests: true });
  try {
    const events = [];
    const origLog = console.log;
    console.log = (...a) => events.push(a.join(' '));
    const fe = (cmd) => { events.push('CALL:' + cmd); return ''; };
    try {
      await sdwShipPr.runShipPr({ projectRoot: tmpDir, config, head: 'develop', base: 'master', dryRun: false }, fe);
    } finally {
      console.log = origLog;
    }
    const finished = events.filter(l => /\[sdw-ship-pr\].*finished after \d+ms\./i.test(l));
    assert.ok(finished.length >= 1, `expected at least one finished-after line (found ${finished.length})`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00197 AC5: runAllTests test gate logs failed-after when command throws', async () => {
  const { tmpDir, config } = setupWorkspace({ runAllTests: true });
  try {
    const events = [];
    const origLog = console.log;
    console.log = (...a) => events.push(a.join(' '));
    const fe = (cmd) => { throw new Error('boom-test-gate'); };
    try {
      await sdwShipPr.runShipPr({ projectRoot: tmpDir, config, head: 'develop', base: 'master', dryRun: false }, fe);
    } catch (e) {
      // may throw or record failure; ignore
    } finally {
      console.log = origLog;
    }
    const failed = events.filter(l => /\[sdw-ship-pr\].*failed after \d+ms:/i.test(l));
    assert.ok(failed.length >= 1, `expected at least one failed-after line (found ${failed.length})`);
    assert.match(failed[0], /boom-test-gate/, 'failed-after line must carry the error message');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// AC7: --json stdout strictly parseable.
test('00197 AC7: --json mode keeps stdout parseable when run via CLI', () => {
  const { execSync } = require('child_process');
  const scriptPath = path.resolve(__dirname, '..', 'skills', 'sdw-ship-pr', 'scripts', 'sdw_ship_pr.cjs');
  const stdout = execSync(`node "${scriptPath}" --dry-run --json`, {
    cwd: path.resolve(__dirname, '..'),
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let parsed;
  assert.doesNotThrow(() => { parsed = JSON.parse(stdout); });
  assert.equal(typeof parsed, 'object');
  assert.ok('success' in parsed);
  assert.ok('shipStatus' in parsed);
});

// AC8: report shape preserved.
test('00197 AC8: ship report retains core fields', async () => {
  const { tmpDir, config } = setupWorkspace();
  try {
    const report = await sdwShipPr.runShipPr({ projectRoot: tmpDir, config, head: 'develop', base: 'master', dryRun: true });
    assert.ok(report, 'report must be returned');
    assert.ok('success' in report);
    assert.ok('shipStatus' in report);
    assert.ok('prePrPassed' in report);
    assert.ok('pullRequest' in report);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});