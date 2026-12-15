'use strict';

// Spec 00132 / issue #197 (Retro RETRO-006): sdw-ship-pr's convergence waits
// logged entry into the native check watch and the fallback warning, then
// waited silently. Poll-interval sleeps (20 s default), the confirmation
// settle (>= 20 s), native watches (minutes), and the preceding local `npm
// test` gate (~2 min) produced no elapsed/progress lines, so a healthy
// bounded wait looked like a hang and was interrupted mid-settle.
//
// Contract asserted here:
// - AC1: a poll sleep longer than one poll interval emits periodic progress
//   lines with elapsed time and the current check summary; no wait means no
//   progress lines; the native watch path announces its bounded-wait budget
//   before the watch blocks.
// - AC2: the pre-PR test gate announces that the gate is running, with an
//   expected duration, before the test command is executed.
// - AC3: adding progress logging preserves the existing settle bounds:
//   maximum rounds, the non-zero confirmation settle, and the merge settle
//   timeout.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const os = require('os');

const sdwShipPr = require('../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');

const PENDING_CHECK = { name: 'test', state: 'pending', bucket: 'pending', link: 'https://github.com/fake-owner/fake-repo/actions/runs/222/job/2' };
const PASS_CHECK = { name: 'test', state: 'pass', bucket: 'pass', link: 'https://github.com/fake-owner/fake-repo/actions/runs/222/job/2' };

function setupTestWorkspace(overrides = {}) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-ship-wait-progress-'));
  const sdwDir = path.join(tmpDir, '.sdw');
  fs.mkdirSync(path.join(sdwDir, 'state'), { recursive: true });
  const config = {
    scmProvider: 'github',
    baseBranch: 'master',
    pushDelivery: false,
    scmCodeReviewEnabled: true,
    requiredBuild: false,
    runAllTests: false,
    securityChecksEnabled: false,
    ...overrides
  };
  fs.writeFileSync(path.join(sdwDir, 'config.json'), JSON.stringify(config, null, 2), 'utf8');
  return { tmpDir, config };
}

// Captures console.log lines and every executor call into one ordered event
// list so a test can assert that a log line was emitted before a command ran.
function startCapture() {
  const events = [];
  const originalLog = console.log;
  const originalWarn = console.warn;
  console.log = (...args) => { events.push({ type: 'log', line: args.join(' ') }); };
  console.warn = (...args) => { events.push({ type: 'warn', line: args.join(' ') }); };
  return {
    events,
    logLines: () => events.filter(e => e.type === 'log' || e.type === 'warn').map(e => e.line),
    restore: () => { console.log = originalLog; console.warn = originalWarn; }
  };
}

// Fake SCM executor: `gh pr checks` snapshots follow `script` in call order
// (clamped at the last entry); native watch is exercised only when asked.
function fakeChecksExecutor(script, events, options = {}) {
  let checksCalls = 0;
  return (cmd) => {
    events.push({ type: 'call', cmd });
    if (cmd.includes('gh run watch --help')) {
      return options.nativeWatch
        ? 'FLAGS\n      --exit-status   Exit with non-zero status if run fails\n      --interval      Refresh interval'
        : '';
    }
    if (cmd.includes('gh run watch')) return '';
    if (cmd.includes('pr checks --help')) return '';
    if (cmd.includes('pr checks')) return JSON.stringify(script[Math.min(checksCalls++, script.length - 1)]);
    if (cmd.includes('reviewThreads')) {
      return JSON.stringify({ data: { repository: { pullRequest: { reviewThreads: { nodes: [] } } } } });
    }
    if (cmd.includes('gh repo view')) return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
    if (cmd.includes('gh pr list')) return JSON.stringify([{ number: 42, url: 'https://github.com/fake-owner/fake-repo/pull/42', headRefName: 'develop', baseRefName: 'master' }]);
    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
    if (cmd.includes('gh auth status')) return 'Logged in';
    return '';
  };
}

// A convergence heartbeat: a ship-pr line carrying elapsed time and some
// current check summary (state names or a check count). Round-boundary lines
// ("Convergence round N/M") do not qualify; the line must describe a wait.
const ELAPSED_RE = /(elapsed|waited|waiting\s+for|after)\b[^\n]*\b\d+(\.\d+)?\s*(ms|s|sec|secs|second|seconds|m|min|mins|minute|minutes)\b/i;
const SUMMARY_RE = /(\b\d+\s+checks?\b|\bchecks?\b|\bpending\b|\bpass\w*\b|\bfail\w*\b)/i;

function isProgressLine(line) {
  if (!/\[sdw-ship-pr\]/i.test(line)) return false;
  if (/Convergence round \d+\/\d+/i.test(line)) return false;
  return ELAPSED_RE.test(line) && SUMMARY_RE.test(line);
}

test('00132 AC1: a poll sleep beyond the poll interval emits progress lines with elapsed time and the check summary', { timeout: 30000 }, async () => {
  const { tmpDir, config } = setupTestWorkspace();
  const capture = startCapture();
  const fakeExecutor = fakeChecksExecutor([[PENDING_CHECK]], capture.events);
  try {
    await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 2,
      pollIntervalMs: 100,
      checksStartTimeoutMs: 1000,
      checksStartIntervalMs: 10
    }, fakeExecutor);

    // maxIterations: 2 with a still-pending check waits once (round 2 is the
    // last round, so it does not settle again): one 100ms poll sleep.
    const progress = capture.logLines().filter(isProgressLine);
    assert.ok(progress.length >= 1, `The 100ms poll sleep beyond one poll interval must log a progress line (found ${progress.length})`);
    for (const line of progress) {
      assert.match(line, ELAPSED_RE, `The progress line reports elapsed time: ${line}`);
      assert.match(line, SUMMARY_RE, `The progress line reports the current check summary: ${line}`);
    }
  } finally {
    capture.restore();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00132 AC1: progress lines follow the poll cadence instead of spamming round boundaries', { timeout: 30000 }, async () => {
  const { tmpDir, config } = setupTestWorkspace();
  const capture = startCapture();
  const fakeExecutor = fakeChecksExecutor([[PENDING_CHECK]], capture.events);
  try {
    const startedAt = Date.now();
    await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 2,
      pollIntervalMs: 100,
      checksStartTimeoutMs: 1000,
      checksStartIntervalMs: 10
    }, fakeExecutor);
    const elapsedMs = Date.now() - startedAt;

    // One wait of one poll interval: at least one heartbeat, and no more than
    // a few (a per-interval cadence, not a hot loop).
    const progress = capture.logLines().filter(isProgressLine);
    assert.ok(elapsedMs >= 90, `The poll-interval sleep must actually elapse (elapsed ${elapsedMs}ms)`);
    assert.ok(progress.length >= 1, `The bounded wait emits at least one progress line (found ${progress.length})`);
    assert.ok(progress.length <= 3, `Progress lines stay on the poll cadence rather than spamming (found ${progress.length})`);
  } finally {
    capture.restore();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00132 AC1: no poll sleep means no convergence progress lines', { timeout: 30000 }, async () => {
  const { tmpDir, config } = setupTestWorkspace();
  const capture = startCapture();
  const fakeExecutor = fakeChecksExecutor([[PENDING_CHECK]], capture.events);
  try {
    await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 2,
      pollIntervalMs: 0
    }, fakeExecutor);

    const progress = capture.logLines().filter(isProgressLine);
    assert.strictEqual(progress.length, 0, 'Without a wait beyond one poll interval there is nothing to report as progress');
  } finally {
    capture.restore();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00132 AC1: the native check watch announces its bounded-wait budget before the watch blocks', { timeout: 30000 }, async () => {
  const { tmpDir, config } = setupTestWorkspace();
  const capture = startCapture();
  const fakeExecutor = fakeChecksExecutor([[PENDING_CHECK]], capture.events, { nativeWatch: true });
  try {
    await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 1,
      pollIntervalMs: 100,
      checksStartTimeoutMs: 1000,
      checksStartIntervalMs: 10
    }, fakeExecutor);

    const watchIndex = capture.events.findIndex(e => e.type === 'call' && e.cmd.includes('gh run watch'));
    assert.ok(watchIndex > 0, 'The native check watch path is exercised');
    const budgetLine = capture.events.slice(0, watchIndex).some(e =>
      (e.type === 'log' || e.type === 'warn')
      && /watch/i.test(e.line)
      && /\b\d+(\.\d+)?\s*(ms|s|sec|secs|second|seconds|min|mins|minute|minutes)\b/i.test(e.line)
    );
    assert.ok(budgetLine, 'The native watch logs its expected wait budget before blocking, so a healthy watch is distinguishable from a hang');
  } finally {
    capture.restore();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00132 AC1 (judge round 2): the native check watch emits an elapsed+summary heartbeat before the watch blocks', { timeout: 30000 }, async () => {
  const { tmpDir, config } = setupTestWorkspace();
  const capture = startCapture();
  const fakeExecutor = fakeChecksExecutor([[PENDING_CHECK]], capture.events, { nativeWatch: true });
  try {
    await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 2,
      pollIntervalMs: 100,
      checksStartTimeoutMs: 1000,
      checksStartIntervalMs: 10
    }, fakeExecutor);

    // The real watch command (not the --help capability probe) blocks until
    // the run settles, so a progress heartbeat must be visible before it.
    const watchIndex = capture.events.findIndex(e => e.type === 'call' && e.cmd.includes('gh run watch') && e.cmd.includes('--exit-status'));
    assert.ok(watchIndex > 0, 'The native check watch path executes the gh run watch command');
    const heartbeat = capture.events.slice(0, watchIndex)
      .filter(e => e.type === 'log' || e.type === 'warn')
      .map(e => e.line)
      .filter(isProgressLine)
      .find(line => /native/i.test(line));
    assert.ok(heartbeat, 'An elapsed+summary heartbeat naming the native watch is emitted before the watch blocks');
    assert.ok(!capture.logLines().some(line => /falling back to the poll interval/i.test(line)), 'A successful native watch keeps its exit semantics: no poll-interval fallback sleep');
  } finally {
    capture.restore();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00132 AC1 (judge round 3): the segmented native watch logs elapsed+summary between timeout-killed chunks', { timeout: 30000 }, async () => {
  const { tmpDir, config } = setupTestWorkspace();
  const capture = startCapture();
  const baseExecutor = fakeChecksExecutor([[PENDING_CHECK]], capture.events, { nativeWatch: true });
  const watchTimeouts = [];
  let watchSegments = 0;
  // Simulate the production execSync watch: segments 1-2 are killed by
  // their segment timeout (ETIMEDOUT/SIGTERM, exactly what execSync
  // throws and the GitHub provider translates into a timed-out entry),
  // segment 3 completes. A setInterval heartbeat can never tick while
  // execSync blocks the event loop, so progress must appear between
  // segments, where the loop is free again.
  const fakeExecutor = (cmd, opts) => {
    if (cmd.includes('gh run watch') && cmd.includes('--exit-status')) {
      watchSegments += 1;
      watchTimeouts.push(opts && opts.timeout);
      capture.events.push({ type: 'call', cmd });
      if (watchSegments <= 2) {
        const err = new Error('command timed out');
        err.code = 'ETIMEDOUT';
        err.killed = true;
        err.signal = 'SIGTERM';
        throw err;
      }
      return '';
    }
    return baseExecutor(cmd, opts);
  };
  try {
    await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 2,
      pollIntervalMs: 100,
      checksStartTimeoutMs: 1000,
      checksStartIntervalMs: 10
    }, fakeExecutor);

    assert.strictEqual(watchSegments, 3, 'The timeout-killed chunks re-watch until the completing chunk, instead of one unbounded blocking watch');
    const segmentIndices = capture.events
      .map((e, i) => (e.type === 'call' && e.cmd.includes('gh run watch') && e.cmd.includes('--exit-status') ? i : -1))
      .filter(i => i >= 0);
    assert.strictEqual(segmentIndices.length, 3, 'Three watch segments are recorded in the ordered event stream');
    const segmentMs = Math.max(1000, 100);
    assert.ok(watchTimeouts.every(t => t === segmentMs), `Each chunk watch timeout is one poll cadence (${segmentMs}ms), got ${JSON.stringify(watchTimeouts)}`);
    assert.ok(watchSegments <= Math.ceil(600000 / segmentMs), 'Watch segments stay bounded by the existing 600000ms native watch budget divided by the cadence');

    let betweenProgress = 0;
    for (let s = 0; s + 1 < segmentIndices.length; s++) {
      const gap = capture.events.slice(segmentIndices[s] + 1, segmentIndices[s + 1])
        .filter(e => e.type === 'log' || e.type === 'warn')
        .map(e => e.line)
        .filter(line => isProgressLine(line) && /native/i.test(line));
      assert.ok(gap.length >= 1, `An elapsed+summary native-watch progress line is emitted between segments ${s + 1} and ${s + 2}`);
      betweenProgress += gap.length;
    }
    assert.ok(betweenProgress >= 2, `At least two progress lines appear between watch segments (found ${betweenProgress})`);
    assert.ok(!capture.logLines().some(line => /falling back to the poll interval/i.test(line)), 'The completing chunk keeps its success semantics: no poll-interval fallback');
  } finally {
    capture.restore();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00132 AC1 (judge round 2): a poll sleep emits its first heartbeat at wait start, not only at its end', { timeout: 30000 }, async () => {
  const { tmpDir, config } = setupTestWorkspace();
  const capture = startCapture();
  const fakeExecutor = fakeChecksExecutor([[PENDING_CHECK]], capture.events);
  try {
    await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 2,
      pollIntervalMs: 100,
      checksStartTimeoutMs: 1000,
      checksStartIntervalMs: 10
    }, fakeExecutor);

    const progress = capture.logLines().filter(isProgressLine);
    assert.ok(progress.length >= 1, 'The poll sleep emits progress lines');
    const firstElapsed = Number(progress[0].match(/elapsed\s+(\d+)\s*ms/i)[1]);
    assert.ok(firstElapsed < 50, `The first heartbeat is an entry heartbeat at wait start (elapsed ${firstElapsed}ms), well before the 100ms sleep ends`);
  } finally {
    capture.restore();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00132 AC1 (judge round 2): the merge settle poll logs progress like the convergence poll sleep', { timeout: 30000 }, async () => {
  const { tmpDir, config } = setupTestWorkspace();
  const capture = startCapture();
  const mergeEvents = [];
  const baseExecutor = fakeChecksExecutor([[PASS_CHECK], [PASS_CHECK], [PENDING_CHECK]], capture.events);
  const fakeExecutor = (cmd) => {
    if (cmd.includes('gh pr merge')) {
      mergeEvents.push(cmd);
      capture.events.push({ type: 'call', cmd });
      return '';
    }
    return baseExecutor(cmd);
  };
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 1,
      pollIntervalMs: 0,
      merge: true,
      mergePollIntervalMs: 1000,
      mergeSettleTimeoutMs: 1200
    }, fakeExecutor);

    const mergeIndex = capture.events.findIndex(e => e.type === 'call' && e.cmd.includes('gh pr merge'));
    assert.ok(mergeIndex > 0, 'The merge settle loop runs and the merge gate is attempted');
    const mergeProgress = capture.events.slice(0, mergeIndex)
      .filter(e => e.type === 'log' || e.type === 'warn')
      .map(e => e.line)
      .filter(line => /waiting for merge/i.test(line) && isProgressLine(line));
    assert.ok(mergeProgress.length >= 1, 'The merge settle sleep emits elapsed+summary progress lines before the merge attempt');
    assert.strictEqual(mergeEvents.length, 1, 'The merge gate is attempted exactly once');
    assert.strictEqual(report.merge.status, 'awaiting_merge', 'Unsettled required checks at the bound stay awaiting_merge');
  } finally {
    capture.restore();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00132 AC2: the pre-PR test gate announces itself with an expected duration before the test command runs', { timeout: 30000 }, async () => {
  const { tmpDir, config } = setupTestWorkspace({
    runAllTests: true,
    verification: { testCommand: 'npm test', timeoutMs: 1000 }
  });
  const capture = startCapture();
  const fakeExecutor = fakeChecksExecutor([[PASS_CHECK]], capture.events);
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 1,
      pollIntervalMs: 0
    }, fakeExecutor);

    const testCallIndex = capture.events.findIndex(e => e.type === 'call' && e.cmd === 'npm test');
    assert.ok(testCallIndex > 0, 'The pre-PR test gate executed the configured test command');
    const announcement = capture.events.slice(0, testCallIndex).find(e =>
      (e.type === 'log' || e.type === 'warn')
      && /(runAllTests|test gate|test suite|running tests)/i.test(e.line)
      && /(expect\w*|approx\w*|about|typically|usually|up to|budget|minute|mins?\b|seconds?\b|secs?\b)/i.test(e.line)
    );
    assert.ok(announcement, 'The gate logs that it is running, with an expected duration, before executing the test command');
    assert.ok(report.prePrBoard.some(row => row.check === 'tests' && row.status === 'pass'), 'The annotated gate still records its real outcome');
  } finally {
    capture.restore();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00132 AC3: progress logging preserves the maximum convergence rounds bound', { timeout: 30000 }, async () => {
  const { tmpDir, config } = setupTestWorkspace();
  const capture = startCapture();
  const fakeExecutor = fakeChecksExecutor([[PENDING_CHECK]], capture.events);
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 2,
      pollIntervalMs: 50,
      checksStartTimeoutMs: 1000,
      checksStartIntervalMs: 10
    }, fakeExecutor);

    assert.strictEqual(report.reviewConvergence.rounds, 2, 'Convergence stops at the configured maximum rounds');
    assert.strictEqual(report.reviewConvergence.converged, false, 'Pending checks never converge');
    assert.strictEqual(report.shipStatus, 'review_pending');
  } finally {
    capture.restore();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00132 AC3: progress logging preserves the non-zero confirmation settle', { timeout: 30000 }, async () => {
  const { tmpDir, config } = setupTestWorkspace();
  const capture = startCapture();
  const fakeExecutor = fakeChecksExecutor([[PASS_CHECK]], capture.events);
  try {
    const startedAt = Date.now();
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 1,
      pollIntervalMs: 50,
      checksStartTimeoutMs: 1000,
      checksStartIntervalMs: 10
    }, fakeExecutor);
    const elapsedMs = Date.now() - startedAt;

    assert.strictEqual(report.reviewConvergence.converged, true, 'A stable all-pass snapshot converges');
    assert.ok(elapsedMs >= 900, `The confirmation settle still waits at least max(pollIntervalMs, 1000) ms before the confirmation snapshot (elapsed ${elapsedMs}ms)`);
  } finally {
    capture.restore();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00132 AC3: progress logging preserves the bounded merge settle timeout', { timeout: 30000 }, async () => {
  const { tmpDir, config } = setupTestWorkspace();
  const capture = startCapture();
  const mergeEvents = [];
  const baseExecutor = fakeChecksExecutor([[PASS_CHECK], [PASS_CHECK], [PENDING_CHECK]], capture.events);
  const fakeExecutor = (cmd) => {
    if (cmd.includes('gh pr merge')) {
      mergeEvents.push(cmd);
      capture.events.push({ type: 'call', cmd });
      return '';
    }
    return baseExecutor(cmd);
  };
  try {
    const startedAt = Date.now();
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 1,
      pollIntervalMs: 0,
      merge: true,
      mergePollIntervalMs: 1000,
      mergeSettleTimeoutMs: 1200
    }, fakeExecutor);
    const elapsedMs = Date.now() - startedAt;

    assert.ok(elapsedMs < 15000, `The merge settle wait stays bounded by mergeSettleTimeoutMs (elapsed ${elapsedMs}ms)`);
    assert.strictEqual(mergeEvents.length, 1, 'The merge gate is reached and attempted once');
    assert.strictEqual(report.merge.status, 'awaiting_merge', 'Unsettled required checks at the bound stay awaiting_merge');
    assert.strictEqual(report.shipStatus, 'awaiting_merge');
    assert.strictEqual(report.success, false);
  } finally {
    capture.restore();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00137 AC4/AC5: the bounded poll emits segmented attempt progress on an empty rollup and then terminates', { timeout: 30000 }, async () => {
  const { tmpDir, config } = setupTestWorkspace();
  const capture = startCapture();
  const fakeExecutor = fakeChecksExecutor([[]], capture.events);
  try {
    const startedAt = Date.now();
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 5,
      pollIntervalMs: 100,
      checksStartTimeoutMs: 120,
      checksStartIntervalMs: 10
    }, fakeExecutor);
    const elapsedMs = Date.now() - startedAt;

    assert.ok(elapsedMs < 5000, `The empty-rollup poll terminates at its bound (elapsed ${elapsedMs}ms)`);
    const progress = capture.logLines().filter(isProgressLine);
    assert.ok(progress.length >= 2, `Each bounded poll segment logs elapsed+summary progress (found ${progress.length})`);
    const segments = progress.filter(line => /Waiting for checks to start/.test(line));
    assert.ok(segments.length >= 2, `Segmented poll progress lines are emitted per attempt (found ${segments.length})`);
    assert.ok(segments.every(line => /attempt \d+/.test(line) && /checks-start timeout 120ms/.test(line)),
      `Progress lines carry the attempt count and the timeout bound: ${segments[0] || ''}`);
    assert.ok(report.reviewConvergence.rounds < 5, 'The wait terminates instead of consuming every convergence round');
    assert.match(report.reviewConvergence.rollupError, /Malformed or empty check rollup/, 'The terminated wait carries the clear rollup error');
    assert.strictEqual(report.reviewConvergence.converged, false);
    assert.strictEqual(report.shipStatus, 'review_pending');
  } finally {
    capture.restore();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
