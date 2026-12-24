const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync, spawnSync } = require('child_process');

const sdwShipPr = require('../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');

const SCRIPT_PATH = path.resolve(__dirname, '../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');

// AC1 bundle: subcommands and representative current options must appear in usage.
const EXPECTED_SUBCOMMANDS = ['list-threads', 'resolve-thread', 'check-status', 'dirty-plan'];
const EXPECTED_OPTIONS = ['--spec', '--run-id', '--push', '--poll-pr', '--merge', '--dry-run', '--json', '--help'];

function git(tmpDir, args) {
  return execSync(`git ${args}`, { cwd: tmpDir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

// A temp git repo with a dirty worktree and a run-state file, plus fake
// `gh`/`az` executables on PATH logging every invocation to a temp file.
// Real provider CLIs are never invoked in these tests.
function setupFixture() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-ship-pr-help-'));
  const binDir = path.join(tmpDir, 'bin');
  const logPath = path.join(tmpDir, 'provider-calls.log');
  fs.mkdirSync(binDir, { recursive: true });
  for (const exe of ['gh', 'az']) {
    const fakePath = path.join(binDir, exe);
    fs.writeFileSync(fakePath, `#!/bin/sh\necho "${exe} $@" >> "${logPath}"\nexit 0\n`, { encoding: 'utf8', mode: 0o755 });
  }

  git(tmpDir, 'init -q -b main');
  git(tmpDir, 'config user.email "help-test@example.com"');
  git(tmpDir, 'config user.name "help-test"');
  fs.writeFileSync(path.join(tmpDir, 'tracked.txt'), 'clean\n', 'utf8');
  git(tmpDir, 'add tracked.txt');
  git(tmpDir, 'commit -q -m init');

  // Dirty worktree + run state that help/error paths must leave untouched.
  fs.writeFileSync(path.join(tmpDir, 'tracked.txt'), 'clean\ndirty-change\n', 'utf8');
  fs.writeFileSync(path.join(tmpDir, 'untracked.txt'), 'untracked\n', 'utf8');
  const stateDir = path.join(tmpDir, '.sdw', 'state');
  fs.mkdirSync(stateDir, { recursive: true });
  const statePath = path.join(stateDir, 'run-help.state.json');
  const stateBefore = `${JSON.stringify({ runId: 'run-help', status: 'in_progress' }, null, 2)}\n`;
  fs.writeFileSync(statePath, stateBefore, 'utf8');

  const snapshot = () => ({
    status: git(tmpDir, 'status --porcelain -uall'),
    tracked: fs.readFileSync(path.join(tmpDir, 'tracked.txt'), 'utf8'),
    untracked: fs.readFileSync(path.join(tmpDir, 'untracked.txt'), 'utf8'),
    state: fs.readFileSync(statePath, 'utf8'),
    stateBefore,
    log: fs.existsSync(logPath) ? fs.readFileSync(logPath, 'utf8') : ''
  });

  return { tmpDir, binDir, logPath, statePath, snapshot };
}

function runCli(fixture, args) {
  const env = { ...process.env, PATH: `${fixture.binDir}${path.delimiter}${process.env.PATH}` };
  delete env.NODE_TEST_CONTEXT;
  return spawnSync(process.execPath, [SCRIPT_PATH, ...args], {
    cwd: fixture.tmpDir,
    env,
    encoding: 'utf8'
  });
}

function assertNoSideEffects(fixture, before) {
  const after = fixture.snapshot();
  assert.strictEqual(after.log, '', 'no fake gh/az invocation may be logged');
  assert.strictEqual(after.status, before.status, 'worktree status unchanged');
  assert.strictEqual(after.tracked, before.tracked, 'tracked file content unchanged');
  assert.strictEqual(after.untracked, before.untracked, 'untracked file content unchanged');
  assert.strictEqual(after.state, before.state, 'run state unchanged');
}

test('AC1/AC2/AC5: --help prints usage naming subcommands and options, exits 0, with zero side effects', () => {
  const fixture = setupFixture();
  try {
    const before = fixture.snapshot();
    const result = runCli(fixture, ['--help']);
    assert.strictEqual(result.status, 0, `expected exit 0, stderr: ${result.stderr}`);
    for (const subcommand of EXPECTED_SUBCOMMANDS) {
      assert.ok(result.stdout.includes(subcommand), `usage names subcommand ${subcommand}`);
    }
    for (const option of EXPECTED_OPTIONS) {
      assert.ok(result.stdout.includes(option), `usage names option ${option}`);
    }
    assertNoSideEffects(fixture, before);
  } finally {
    fs.rmSync(fixture.tmpDir, { recursive: true, force: true });
  }
});

test('AC1/AC2/AC5: -h prints usage and exits 0 with zero side effects', () => {
  const fixture = setupFixture();
  try {
    const before = fixture.snapshot();
    const result = runCli(fixture, ['-h']);
    assert.strictEqual(result.status, 0, `expected exit 0, stderr: ${result.stderr}`);
    assert.ok(result.stdout.includes('list-threads'), 'usage names subcommands');
    assert.ok(result.stdout.includes('--dry-run'), 'usage names options');
    assertNoSideEffects(fixture, before);
  } finally {
    fs.rmSync(fixture.tmpDir, { recursive: true, force: true });
  }
});

test('AC3/AC5: unknown flag --bogus errors naming the flag, exits non-zero, with zero side effects', () => {
  const fixture = setupFixture();
  try {
    const before = fixture.snapshot();
    const result = runCli(fixture, ['--bogus']);
    assert.notStrictEqual(result.status, 0, 'expected a non-zero exit');
    assert.ok(`${result.stdout}\n${result.stderr}`.includes('--bogus'), 'error names --bogus');
    assertNoSideEffects(fixture, before);
  } finally {
    fs.rmSync(fixture.tmpDir, { recursive: true, force: true });
  }
});

test('AC3/AC5: typo flag --dry-runn is refused instead of falling through to shipping', () => {
  const fixture = setupFixture();
  try {
    const before = fixture.snapshot();
    const result = runCli(fixture, ['--dry-runn']);
    assert.notStrictEqual(result.status, 0, 'expected a non-zero exit');
    assert.ok(`${result.stdout}\n${result.stderr}`.includes('--dry-runn'), 'error names --dry-runn');
    assertNoSideEffects(fixture, before);
  } finally {
    fs.rmSync(fixture.tmpDir, { recursive: true, force: true });
  }
});

test('AC3/AC5: trailing --spec with no value errors naming --spec, with zero side effects', () => {
  const fixture = setupFixture();
  try {
    const before = fixture.snapshot();
    const result = runCli(fixture, ['--spec']);
    assert.notStrictEqual(result.status, 0, 'expected a non-zero exit');
    assert.ok(`${result.stdout}\n${result.stderr}`.includes('--spec'), 'error names --spec');
    assertNoSideEffects(fixture, before);
  } finally {
    fs.rmSync(fixture.tmpDir, { recursive: true, force: true });
  }
});

test('AC3/AC5: --spec followed by another flag (--dry-run) errors naming --spec', () => {
  const fixture = setupFixture();
  try {
    const before = fixture.snapshot();
    const result = runCli(fixture, ['--spec', '--dry-run']);
    assert.notStrictEqual(result.status, 0, 'expected a non-zero exit');
    assert.ok(`${result.stdout}\n${result.stderr}`.includes('--spec'), 'error names --spec');
    assertNoSideEffects(fixture, before);
  } finally {
    fs.rmSync(fixture.tmpDir, { recursive: true, force: true });
  }
});

test('AC3: unknown flag after a valid subcommand is refused before dispatch', () => {
  const fixture = setupFixture();
  try {
    const before = fixture.snapshot();
    const result = runCli(fixture, ['list-threads', '--pr', '3', '--bogus']);
    assert.notStrictEqual(result.status, 0, 'expected a non-zero exit');
    assert.ok(`${result.stdout}\n${result.stderr}`.includes('--bogus'), 'error names --bogus');
    assertNoSideEffects(fixture, before);
  } finally {
    fs.rmSync(fixture.tmpDir, { recursive: true, force: true });
  }
});

test('AC1/AC3/AC4 (unit): parseArgs sets help for --help/-h and records unknown and missing-value args', () => {
  assert.strictEqual(sdwShipPr.parseArgs(['--help']).help, true);
  assert.strictEqual(sdwShipPr.parseArgs(['-h']).help, true);
  assert.deepStrictEqual(sdwShipPr.parseArgs(['--bogus']).unknownArgs, ['--bogus']);
  assert.deepStrictEqual(sdwShipPr.parseArgs(['--dry-runn']).unknownArgs, ['--dry-runn']);
  assert.deepStrictEqual(sdwShipPr.parseArgs(['--spec']).unknownArgs, ['--spec']);
  assert.deepStrictEqual(sdwShipPr.parseArgs(['--spec', '--dry-run']).unknownArgs, ['--spec']);
  assert.deepStrictEqual(sdwShipPr.parseArgs(['--dirty-files']).unknownArgs, ['--dirty-files']);
});

test('AC4 (unit): parseArgs preserves existing results for valid flags, aliases, and subcommands', () => {
  const plain = sdwShipPr.parseArgs(['--dry-run']);
  assert.strictEqual(plain.dryRun, true);
  assert.strictEqual(plain.help, false);
  assert.deepStrictEqual(plain.unknownArgs, []);

  const aliased = sdwShipPr.parseArgs([
    'resolve-thread',
    '--pr-number', '7',
    '--thread-id', 'T1',
    '--comment', 'Fixed it.',
    '--model=anthropic/claude-sonnet-4',
    '--dirty-files=dirty.json',
    '--allow-merge',
    '--poll-pr',
    '--json'
  ]);
  assert.strictEqual(aliased.subcommand, 'resolve-thread');
  assert.strictEqual(aliased.pr, '7');
  assert.strictEqual(aliased.threadId, 'T1');
  assert.strictEqual(aliased.comment, 'Fixed it.');
  assert.strictEqual(aliased.model, 'anthropic/claude-sonnet-4');
  assert.strictEqual(aliased.dirtyFilesPath, 'dirty.json');
  assert.strictEqual(aliased.merge, true);
  assert.strictEqual(aliased.pollPr, true);
  assert.strictEqual(aliased.json, true);
  assert.deepStrictEqual(aliased.unknownArgs, []);

  const ship = sdwShipPr.parseArgs(['--spec', '00210-example', '--run-id', 'run-1', '--push', '--max-iterations', '2']);
  assert.strictEqual(ship.spec, '00210-example');
  assert.strictEqual(ship.runId, 'run-1');
  assert.strictEqual(ship.push, true);
  assert.strictEqual(ship.maxIterations, 2);
  assert.deepStrictEqual(ship.unknownArgs, []);
});
